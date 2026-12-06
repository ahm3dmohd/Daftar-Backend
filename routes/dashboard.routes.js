const router = require("express").Router();
const Product = require("../models/Product");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");

router.use(verifyToken, loadUser, requireCompany);

// round money to 2 decimals so we don't get 10.300000000001
function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

// GET /api/dashboard/inventory (inventory manager)
router.get("/inventory", requireRole("inventory_manager"), async (req, res) => {
  try {
    const products = await Product.find({ company_id: req.companyId, is_active: true })
      .populate("category_id", "name")
      .sort({ quantity: 1 });

    let totalUnits = 0;
    let stockValueAtCost = 0;
    let stockValueAtPrice = 0;
    const lowStock = [];

    for (const product of products) {
      totalUnits += product.quantity;
      stockValueAtCost += product.quantity * product.cost;
      stockValueAtPrice += product.quantity * product.price;

      if (product.quantity <= product.reorder_level) {
        lowStock.push({
          _id: product._id,
          sku: product.sku,
          name: product.name,
          category: product.category_id ? product.category_id.name : null,
          quantity: product.quantity,
          reorder_level: product.reorder_level
        });
      }
    }

    res.status(200).json({
      total_products: products.length,
      total_units: totalUnits,
      stock_value_at_cost: roundMoney(stockValueAtCost),
      stock_value_at_price: roundMoney(stockValueAtPrice),
      low_stock_count: lowStock.length,
      low_stock: lowStock
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
