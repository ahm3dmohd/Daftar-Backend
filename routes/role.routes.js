const router = require("express").Router();
const Role = require("../models/Role");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");



router.use(verifyToken, loadUser, requireCompany);


router.get("/", requireRole("cashier_manager", "inventory_manager"), async (req, res) => {
  try {
    const roles = await Role.find({ company_id: req.companyId, is_active: true }).sort({ name: 1 });
    res.status(200).json(roles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;