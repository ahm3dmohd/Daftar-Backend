const router = require("express").Router();
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");
const StockMovement = require("../models/StockMovement");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");
const validateObjectId = require("../middleware/validateObjectId");

// all product routes need a logged in user inside a company
router.use(verifyToken, loadUser, requireCompany);

// cashiers should not see what the shop paid for a product
function hideCost(req) {
  const isCashier = !req.user.is_superuser && req.user.role && req.user.role.code.startsWith("cashier");
  return isCashier ? "-cost" : "";
}

// list or search active products (all roles), e.g. /api/products?search=milk
router.get("/", async (req, res) => {
  try {
    const filter = { company_id: req.companyId, is_active: true };

    if (typeof req.query.search === "string") {
      // escape symbols like ( or * so they are searched as normal text
      const text = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.name = { $regex: text, $options: "i" };
    }

    const products = await Product.find(filter).select(hideCost(req)).populate("category_id", "name");
    res.status(200).json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// create a product (inventory manager)
router.post("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    // the category must belong to this company
    const category = await Category.findOne({ _id: req.body.category_id, company_id: req.companyId, is_active: true });
    if (!category) {
      return res.status(400).json({ message: "Category not found." });
    }

    const product = await Product.create({
      company_id: req.companyId,
      category_id: req.body.category_id,
      sku: req.body.sku,
      name: req.body.name,
      cost: req.body.cost,
      price: req.body.price,
      tax_rate: req.body.tax_rate,
      reorder_level: req.body.reorder_level,
      quantity: 0 // stock is only added with /receive
    });
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// product details (all roles)
router.get("/:id", validateObjectId, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, company_id: req.companyId })
      .select(hideCost(req))
      .populate("category_id", "name");
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }
    res.status(200).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// edit a product (inventory manager), quantity is NOT changed here
router.patch("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, company_id: req.companyId });
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (req.body.name) product.name = req.body.name;
    if (req.body.sku) product.sku = req.body.sku;
    if (req.body.cost !== undefined) product.cost = req.body.cost;
    if (req.body.price !== undefined) product.price = req.body.price;
    if (req.body.tax_rate !== undefined) product.tax_rate = req.body.tax_rate;
    if (req.body.reorder_level !== undefined) product.reorder_level = req.body.reorder_level;

    await product.save();
    res.status(200).json(product);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// archive a product instead of deleting it (inventory manager)
router.delete("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, company_id: req.companyId });
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    product.is_active = false;
    await product.save();
    res.status(200).json({ message: "Product archived." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// receive stock, body: { quantity, reason } (inventory employee or manager)
router.post("/:id/receive", validateObjectId, requireRole("inventory_employee", "inventory_manager"), async (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ message: "Quantity must be a whole number above 0." });
  }

  // transaction: product and history are saved together, or not at all
  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    const product = await Product.findOne({ _id: req.params.id, company_id: req.companyId, is_active: true }).session(session);
    if (!product) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Product not found." });
    }

    product.quantity = product.quantity + quantity;
    await product.save({ session });

    await StockMovement.create([{
      company_id: req.companyId,
      product_id: product._id,
      performed_by: req.user._id,
      kind: "receipt",
      quantity_delta: quantity,
      reason: req.body.reason
    }], { session });

    await session.commitTransaction();
    res.status(200).json(product);
  } catch (err) {
    await session.abortTransaction();
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    session.endSession();
  }
});

// adjust stock, body: { quantity_delta, reason } e.g. -2 for broken items (inventory manager)
router.post("/:id/adjust", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  const delta = Number(req.body.quantity_delta);
  if (!Number.isInteger(delta) || delta === 0) {
    return res.status(400).json({ message: "quantity_delta must be a whole number and not 0." });
  }
  if (!req.body.reason) {
    return res.status(400).json({ message: "A reason is required." });
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    const product = await Product.findOne({ _id: req.params.id, company_id: req.companyId }).session(session);
    if (!product) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Product not found." });
    }

    // stock can never go below 0
    if (product.quantity + delta < 0) {
      await session.abortTransaction();
      return res.status(400).json({ message: "Not enough stock." });
    }

    product.quantity = product.quantity + delta;
    await product.save({ session });

    await StockMovement.create([{
      company_id: req.companyId,
      product_id: product._id,
      performed_by: req.user._id,
      kind: "adjustment",
      quantity_delta: delta,
      reason: req.body.reason
    }], { session });

    await session.commitTransaction();
    res.status(200).json(product);
  } catch (err) {
    await session.abortTransaction();
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    session.endSession();
  }
});

module.exports = router;
