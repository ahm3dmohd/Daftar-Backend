const router = require("express").Router();
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requirePosAccess = require("../middleware/requirePosAccess");
const validateObjectId = require("../middleware/validateObjectId");
const buildReceipt = require("../utils/receiptPdf");

router.use(verifyToken, loadUser, requireCompany, requirePosAccess);

// Get all active orders for the company, filtered by cashier if not superuser or cashier manager
router.get("/", async function (req, res) {
    try {
        const filter = { company_id: req.companyId , is_active: true };
        if (!req.user.is_superuser && req.user.role.code !== "cashier_manager") {
            filter.cashier_id = req.user._id;
        }
        const orders = await Order.find(filter);
        res.status(200).json(orders);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});
// Get a specific active order by ID for the company, ensuring proper access rights
router.get("/:id", async function (req, res) {
    try {
        const order = await Order.findById(req.params.id);
        if (!order || String(order.company_id) !== String(req.companyId) || !order.is_active) {
            return res.status(400).json({ message: "Order not found." });
        }
        res.status(200).json(order);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});
// Create a new order for the company, ensuring proper stock and calculating totals
// Deduct stock for each product and record stock movements
router.post("/", async function (req, res) {
    let order;
    try {
        const {
            session_id,
            order_items,
            payment_method,
            amount_tendered,
        } = req.body;
        const items = [];
        const productIds = [];

        let subtotal = 0;
        let tax = 0;

        for (let i = 0; i < order_items.length; i++) {
            const { product_id, quantity } = order_items[i];
            const product = await Product.findById(product_id);
            const id = String(product._id);

            if (productIds.includes(id)) {
                return res.status(400).json({
                    message: "Use one line per product.",
                });
            }
            productIds.push(id);
            const amount = Math.round(product.price * 100) * quantity;
            const itemTax = Math.round(amount * product.tax_rate / 100);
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
        let paid = amount_tendered;
        if (payment_method !== "cash") {
            paid = total;
        }
        const orderId = new mongoose.Types.ObjectId();
        order = await Order.create({
            _id: orderId,
            company_id: req.companyId,
            cashier_id: req.user._id,
            session_id: session_id,
            order_items: items,
            status: "completed",
            currency: req.company.currency,
            subtotal: subtotal / 100,
            tax_total: tax / 100,
            total_amount: total,
            payment_method: payment_method,
            amount_tendered: paid,
            change_due: Math.round((paid - total) * 100) / 100,
            receipt_number: "SALE-" + Math.random().toString(36).substring(2, 10),
            receipt_header: req.company.name,
            receipt_footer: req.company.receipt_footer,
            paid_at: new Date(),
        });
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const product = await Product.findByIdAndUpdate(
                item.product_id,
                { $inc: { quantity: -item.quantity } },
            ).where({
                company_id: req.companyId,
                is_active: true,
                quantity: { $gte: item.quantity },
            });
            await StockMovement.create({
                company_id: req.companyId,
                product_id: item.product_id,
                order_id: order._id,
                performed_by: req.user._id,
                kind: "sale",
                quantity_delta: -item.quantity,
            });
        }
        res.status(201).json({
            message: "Order created.",
            order: order,
        });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

// Archive an order by setting its is_active flag to false
router.delete("/:id", async (req, res) => {
    try {
        const order = await Order.findOneAndUpdate(
            { _id: req.params.id, company_id: req.companyId },
            { is_active: false },
        );
        res.status(200).json({ message: "Order archived.", order });
    } catch (err) {
        res.status(400).json({ message: err.message });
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
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;