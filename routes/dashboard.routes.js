const router = require("express").Router();
const Product = require("../models/Product");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");

router.use(verifyToken, loadUser, requireCompany);

// inventory totals and low stock (inventory manager)
router.get("/inventory", requireRole("inventory_manager"), async (req, res) => {
  try {
    const products = await Product.find({ company_id: req.companyId, is_active: true });

    let totalUnits = 0;
    let stockValue = 0;
    const lowStock = [];

    for (const product of products) {
      totalUnits += product.quantity;
      stockValue += product.quantity * product.cost;

      if (product.quantity <= product.reorder_level) {
        lowStock.push(product);
      }
    }

    res.status(200).json({
      total_products: products.length,
      total_units: totalUnits,
      stock_value: Math.round(stockValue * 100) / 100, // round to 2 decimals
      low_stock: lowStock
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
