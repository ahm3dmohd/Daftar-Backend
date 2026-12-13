const router = require("express").Router();
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireSuperuser = require("../middleware/requireSuperuser");

router.use(verifyToken, loadUser, requireCompany, requireSuperuser);

router.get("/", async (req, res) => {
  try {
    res.status(200).json(req.company);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.patch("/", async (req, res) => {
  try {
    const company = req.company;

    if (req.body.address) company.address = req.body.address;
    if (req.body.currency) company.currency = req.body.currency;
    if (req.body.receipt_footer) company.receipt_footer = req.body.receipt_footer;
    if (req.body.logo) company.logo = req.body.logo;

    await company.save();
    res.status(200).json(company);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;