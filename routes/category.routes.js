const router = require("express").Router();
const Category = require("../models/Category");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");
const validateObjectId = require("../middleware/validateObjectId");

// all category routes need a logged in user inside a company
router.use(verifyToken, loadUser, requireCompany);

// list active categories (all roles)
router.get("/", async (req, res) => {
  try {
    const categories = await Category.find({ company_id: req.companyId, is_active: true });
    res.status(200).json(categories);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// create a category (inventory manager)
router.post("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    const category = await Category.create({
      company_id: req.companyId,
      name: req.body.name,
      code: req.body.code
    });
    res.status(201).json(category);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// edit a category (inventory manager)
router.patch("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const category = await Category.findOne({ _id: req.params.id, company_id: req.companyId });
    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    if (req.body.name) category.name = req.body.name;
    if (req.body.code) category.code = req.body.code;

    await category.save();
    res.status(200).json(category);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// archive a category instead of deleting it (inventory manager)
router.delete("/:id", validateObjectId, requireRole("inventory_manager"), async (req, res) => {
  try {
    const category = await Category.findOne({ _id: req.params.id, company_id: req.companyId });
    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    category.is_active = false;
    await category.save();
    res.status(200).json({ message: "Category archived." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
