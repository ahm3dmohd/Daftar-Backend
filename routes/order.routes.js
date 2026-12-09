const router = require("express").Router();
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const PosSession = require("../models/PosSession");
const Company = require("../models/Company");
const StockMovement = require("../models/StockMovement");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requirePosAccess = require("../middleware/requirePosAccess");
const requireRole = require("../middleware/requireRole");
const validateObjectId = require("../middleware/validateObjectId");
const buildReceipt = require("../utils/receiptPdf");

router.use(verifyToken, loadUser, requireCompany, requirePosAccess);

// cashiers only see their own orders, managers and admin see all
function orderFilter(req) {
    const filter = { company_id: req.companyId, is_active: true };
    if (!req.user.is_superuser && req.user.role.code !== "cashier_manager") {
        filter.cashier_id = req.user._id;
    }
    return filter;
}

router.get("/", async function (req, res) {
    try {
        const orders = await Order.find(orderFilter(req)).sort({ createdAt: -1 });
        res.status(200).json(orders);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

router.get("/:id", validateObjectId, async function (req, res) {
    try {
        const order = await Order.findOne({ ...orderFilter(req), _id: req.params.id });
        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }
        res.status(200).json(order);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

// checkout: stock, order and history are saved together, or not at all
router.post("/", async function (req, res) {
    const { session_id, order_items, payment_method, amount_tendered } = req.body;

    if (!Array.isArray(order_items) || order_items.length === 0) {
        return res.status(400).json({ message: "The cart is empty." });
    }

    const session = await mongoose.startSession();
    try {
        let order;

        await session.withTransaction(async () => {
            // the till must be open and belong to this cashier
            const till = await PosSession.findOne({
                _id: session_id,
                company_id: req.companyId,
                open_by_id: req.user._id,
                status: "opened",
            }).session(session);
            if (!till) {
                throw new Error("Open a POS session first.");
            }

            const items = [];
            const productIds = [];
            let subtotal = 0;
            let tax = 0;

            for (const line of order_items) {
                const quantity = Number(line.quantity);
                if (!Number.isInteger(quantity) || quantity < 1) {
                    throw new Error("Quantity must be a whole number above 0.");
                }
                if (productIds.includes(String(line.product_id))) {
                    throw new Error("Use one line per product.");
                }
                productIds.push(String(line.product_id));

                // take the stock only if there is enough, in one step
                const product = await Product.findOneAndUpdate(
                    {
                        _id: line.product_id,
                        company_id: req.companyId,
                        is_active: true,
                        quantity: { $gte: quantity },
                    },
                    { $inc: { quantity: -quantity } },
                    { session },
                );
                if (!product) {
                    throw new Error("Product not found or not enough stock.");
                }

                // money is worked out in halalas (cents) so it rounds cleanly
                const amount = Math.round(product.price * 100) * quantity;
                const itemTax = Math.round((amount * product.tax_rate) / 100);
                subtotal += amount;
                tax += itemTax;

                items.push({
                    product_id: product._id,
                    name: product.name,
                    sku: product.sku,
                    quantity: quantity,
                    price: product.price,
                    tax_rate: product.tax_rate,
                    line_subtotal: amount / 100,
                    line_tax: itemTax / 100,
                    line_total: (amount + itemTax) / 100,
                });
            }

            const total = (subtotal + tax) / 100;
            let paid = Number(amount_tendered);
            if (payment_method !== "cash") {
                paid = total;
            }
            if (Number.isNaN(paid) || paid < total) {
                throw new Error("Amount paid is less than the total.");
            }

            // next receipt number for this company, e.g. SALE-000123
            const company = await Company.findByIdAndUpdate(
                req.companyId,
                { $inc: { receipt_seq: 1 } },
                { returnDocument: "after", session },
            );

            // create() needs an array when it runs inside a transaction
            const created = await Order.create(
                [
                    {
                        company_id: req.companyId,
                        cashier_id: req.user._id,
                        session_id: till._id,
                        order_items: items,
                        status: "completed",
                        currency: req.company.currency,
                        subtotal: subtotal / 100,
                        tax_total: tax / 100,
                        total_amount: total,
                        payment_method: payment_method,
                        amount_tendered: paid,
                        change_due: Math.round((paid - total) * 100) / 100,
                        receipt_number: "SALE-" + String(company.receipt_seq).padStart(6, "0"),
                        receipt_header: req.company.name,
                        receipt_footer: req.company.receipt_footer,
                        paid_at: new Date(),
                    },
                ],
                { session },
            );
            order = created[0];

            await StockMovement.insertMany(
                items.map((item) => ({
                    company_id: req.companyId,
                    product_id: item.product_id,
                    order_id: order._id,
                    performed_by: req.user._id,
                    kind: "sale",
                    quantity_delta: -item.quantity,
                })),
                { session },
            );
        });

        res.status(201).json({ message: "Order created.", order: order });
    } catch (err) {
        res.status(400).json({ message: err.message });
    } finally {
        session.endSession();
    }
});

// archive an order (cashier manager), it stays in the database
router.delete("/:id", validateObjectId, requireRole("cashier_manager"), async (req, res) => {
    try {
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, company_id: req.companyId },
            { is_active: false },
            { returnDocument: "after" },
        );
        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }
        res.status(200).json({ message: "Order archived.", order });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

// Download a PDF receipt for a completed order
router.get("/:id/receipt", validateObjectId, async function (req, res) {
    try {
        const filter = { _id: req.params.id, company_id: req.companyId };
        // cashiers can only print their own receipts, same rule as GET /orders
        if (!req.user.is_superuser && req.user.role.code !== "cashier_manager") {
            filter.cashier_id = req.user._id;
        }
        const order = await Order.findOne(filter).populate("cashier_id", "username");
        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }
        if (order.status !== "completed") {
            return res.status(400).json({ message: "Order is not completed yet." });
        }
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "inline; filename=receipt-" + order.receipt_number + ".pdf");
        buildReceipt(order, res);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Internal Server Error" });
    }
});

module.exports = router;
