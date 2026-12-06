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

// every product route needs a logged in user inside a company
router.use(verifyToken, loadUser, requireCompany);

// only the inventory manager and the admin can see the cost price
function canSeeCost(user) {
  return user.is_superuser || (user.role && user.role.code === "inventory_manager");
}

// GET /api/products?search=milk&category_id=... (all roles)
router.get("/", async (req, res) => {
  try {
    const filter = { company_id: req.companyId };

    if (req.query.include_archived !== "true") {
      filter.is_active = true;
    }

    if (req.query.category_id) {
      filter.category_id = req.query.category_id;
    }

    // only search with plain text, ?search=a&search=b would send an array
    if (typeof req.query.search === "string" && req.query.search) {
      // escape special characters so the search text is treated as plain text
      const text = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: text, $options: "i" } },
        { sku: { $regex: text, $options: "i" } }
      ];
    }

    let query = Product.find(filter).populate("category_id", "name code").sort({ name: 1 });

    if (!canSeeCost(req.user)) {
      query = query.select("-cost");
    }

    const products = await query;
    res.status(200).json(products);
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ message: "Invalid category_id." });
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// POST /api/products (inventory manager)
router.post("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    const { category_id, sku, name, cost, price, tax_rate, reorder_level } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(category_id)) {
      return res.status(400).json({ message: "A valid category_id is required." });
    }

    // the category must belong to this company and not be archived
    const category = await Category.findOne({ _id: category_id, company_id: req.companyId, is_active: true });
    if (!category) {
      return res.status(400).json({ message: "Category not found or archived." });
    }

    // new products always start at 0, stock is added with /receive
    const product = await Product.create({
      company_id: req.companyId,
      category_id,
      sku,
      name,
      cost,
      price,
      tax_rate,
      reorder_level,
      quantity: 0
    });

    res.status(201).json(product);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "A product with this SKU already exists." });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// GET /api/products/:id (all roles)
router.get("/:id", validateObjectId, async (req, res) => {
  try {
    let query = Product.findOne({ _id: req.params.id, company_id: req.companyId })
      .populate("category_id", "name code");

    if (!canSeeCost(req.user)) {
      query = query.select("-cost");
    }

    const product = await query;

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.status(200).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// PATCH /api/products/:id (inventory manager), quantity can NOT be changed here
router.patch("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    // req.body is undefined when no JSON is sent
    const body = req.body || {};

    if (body.quantity !== undefined) {
      return res.status(400).json({ message: "Use receive or adjust to change quantity." });
    }

    // only copy the fields we allow to change
    const allowed = ["category_id", "sku", "name", "cost", "price", "tax_rate", "reorder_level", "is_active"];
    const updates = {};
    for (const field of allowed) {
      if (body[field] !== undefined) updates[field] = body[field];
    }

    // a moved product must go to an active category of this company
    if (updates.category_id) {
      if (!mongoose.Types.ObjectId.isValid(updates.category_id)) {
        return res.status(400).json({ message: "Invalid category_id." });
      }
      const category = await Category.findOne({ _id: updates.category_id, company_id: req.companyId, is_active: true });
      if (!category) {
        return res.status(400).json({ message: "Category not found or archived." });
      }
    }

    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId },
      updates,
      { returnDocument: "after", runValidators: true }
    );

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.status(200).json(product);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "A product with this SKU already exists." });
    }
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// DELETE /api/products/:id (inventory manager) archives, does not delete
router.delete("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId },
      { is_active: false },
      { returnDocument: "after" }
    );

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.status(200).json({ message: "Product archived.", product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// POST /api/products/:id/receive  body: { quantity, reason }
router.post("/:id/receive", validateObjectId, requireRole("inventory_employee", "inventory_manager"), async (req, res) => {
  const body = req.body || {};
  const quantity = Number(body.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ message: "Quantity must be a whole number above 0." });
  }

  // a transaction makes sure the product and the history are saved together, or not at all
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId, is_active: true },
      { $inc: { quantity: quantity } },
      { returnDocument: "after", session }
    );

    if (!product) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Product not found." });
    }

    await StockMovement.create(
      [{
        company_id: req.companyId,
        product_id: product._id,
        performed_by: req.user._id,
        kind: "receipt",
        quantity_delta: quantity,
        reason: body.reason || "Stock received"
      }],
      { session }
    );

    await session.commitTransaction();
    res.status(200).json(product);
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    session.endSession();
  }
});

// POST /api/products/:id/adjust  body: { quantity_delta, reason }  e.g. -2 for broken items
router.post("/:id/adjust", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  const body = req.body || {};
  const delta = Number(body.quantity_delta);
  const reason = body.reason;

  if (!Number.isInteger(delta) || delta === 0) {
    return res.status(400).json({ message: "quantity_delta must be a whole number and not 0." });
  }
  if (typeof reason !== "string" || !reason.trim()) {
    return res.status(400).json({ message: "A reason is required." });
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // the quantity check stops stock from going below 0
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId, is_active: true, quantity: { $gte: -delta } },
      { $inc: { quantity: delta } },
      { returnDocument: "after", session }
    );

    if (!product) {
      await session.abortTransaction();

      // find out why it failed: missing product or not enough stock
      const exists = await Product.exists({ _id: req.params.id, company_id: req.companyId, is_active: true });
      if (!exists) {
        return res.status(404).json({ message: "Product not found." });
      }
      return res.status(400).json({ message: "Not enough stock for this adjustment." });
    }

    await StockMovement.create(
      [{
        company_id: req.companyId,
        product_id: product._id,
        performed_by: req.user._id,
        kind: "adjustment",
        quantity_delta: delta,
        reason: reason
      }],
      { session }
    );

    await session.commitTransaction();
    res.status(200).json(product);
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    session.endSession();
  }
});

module.exports = router;
