const router = require("express").Router();
const mongoose = require("mongoose");
const StockMovement = require("../models/StockMovement");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");

router.use(verifyToken, loadUser, requireCompany);

// GET /api/stock-movements?product_id=...&kind=adjustment (inventory manager)
router.get("/", requireRole("inventory_manager"), async (req, res) => {
  try {
    const filter = { company_id: req.companyId };

    if (req.query.product_id) {
      if (!mongoose.Types.ObjectId.isValid(req.query.product_id)) {
        return res.status(400).json({ message: "Invalid product_id." });
      }
      filter.product_id = req.query.product_id;
    }

    if (req.query.kind) {
      filter.kind = req.query.kind;
    }

    // newest first, max 200 so the page stays fast
    const movements = await StockMovement.find(filter)
      .populate("product_id", "name sku")
      .populate("performed_by", "username first_name last_name")
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json(movements);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
