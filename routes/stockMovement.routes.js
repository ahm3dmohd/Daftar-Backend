const router = require("express").Router();
const StockMovement = require("../models/StockMovement");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");

router.use(verifyToken, loadUser, requireCompany);

// stock history, newest first (inventory manager)
router.get("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    const movements = await StockMovement.find({ company_id: req.companyId })
      .populate("product_id", "name sku")
      .populate("performed_by", "username")
      .sort({ createdAt: -1 });
    res.status(200).json(movements);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
