const router = require("express").Router();
const Category = require("../models/Category");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");
const validateObjectId = require("../middleware/validateObjectId");

// every category route needs a logged in user inside a company
router.use(verifyToken, loadUser, requireCompany);

// GET /api/categories (all roles)
router.get("/", async (req, res) => {
  try {
    const filter = { company_id: req.companyId };

    // archived categories are hidden unless ?include_archived=true
    if (req.query.include_archived !== "true") {
      filter.is_active = true;
    }

    const categories = await Category.find(filter).sort({ name: 1 });
    res.status(200).json(categories);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// POST /api/categories (inventory manager)
router.post("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    const { name, code } = req.body || {};

    if (!name || !code) {
      return res.status(400).json({ message: "Name and code are required." });
    }

    // company always comes from the logged in user, never from the body
    const category = await Category.create({ company_id: req.companyId, name, code });
    res.status(201).json(category);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "A category with this name or code already exists." });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// PATCH /api/categories/:id (inventory manager)
router.patch("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    // req.body is undefined when no JSON is sent
    const body = req.body || {};

    // only copy the fields we allow to change
    const updates = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.code !== undefined) updates.code = body.code;
    if (body.is_active !== undefined) updates.is_active = body.is_active;

    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId },
      updates,
      { returnDocument: "after", runValidators: true }
    );

    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    res.status(200).json(category);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "A category with this name or code already exists." });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// DELETE /api/categories/:id (inventory manager) archives, does not delete
router.delete("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, company_id: req.companyId },
      { is_active: false },
      { returnDocument: "after" }
    );

    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    res.status(200).json({ message: "Category archived.", category });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
