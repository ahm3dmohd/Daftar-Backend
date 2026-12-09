const router = require("express").Router();
const jwt = require("jsonwebtoken");
const Company = require("../models/Company");
const Role = require("../models/Role");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireSuperuser = require("../middleware/requireSuperuser");
const validateObjectId = require("../middleware/validateObjectId");

const adminOnly = [verifyToken, loadUser, requireSuperuser];

router.post("/", adminOnly, async (req, res) => {
  try {
    const company = await Company.create({
      name: req.body.name,
      company_code: req.body.company_code,
      owner_name: req.body.owner_name,
      owner_email: req.body.owner_email,
      address: req.body.address,
      currency: req.body.currency,
      receipt_footer: req.body.receipt_footer,
      logo: req.body.logo
    });

    // every company gets the same 4 roles
    try {
      await Role.insertMany([
        { company_id: company._id, name: "Cashier", code: "cashier" },
        { company_id: company._id, name: "Cashier Manager", code: "cashier_manager" },
        { company_id: company._id, name: "Inventory Employee", code: "inventory_employee" },
        { company_id: company._id, name: "Inventory Manager", code: "inventory_manager" }
      ]);
    } catch (err) {
      // a company without roles can't be used, so remove it again
      await Company.deleteOne({ _id: company._id });
      throw err;
    }

    res.status(201).json(company);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.get("/public", async (req, res) => {
  try {
    const companies = await Company.find({ status: "active" }).select("name").sort({ name: 1 });
    res.status(200).json(companies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});
router.get("/", adminOnly, async (req, res) => {
  try {
    const companies = await Company.find();
    res.status(200).json(companies);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.get("/:id", adminOnly, validateObjectId, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: "Company not found." });
    }
    res.status(200).json(company);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.patch("/:id", adminOnly, validateObjectId, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: "Company not found." });
    }

    if (req.body.name) company.name = req.body.name;
    if (req.body.company_code) company.company_code = req.body.company_code;
    if (req.body.owner_name) company.owner_name = req.body.owner_name;
    if (req.body.owner_email) company.owner_email = req.body.owner_email;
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

router.patch("/:id/status", adminOnly, validateObjectId, async (req, res) => {
  try {
    if (req.body.status !== "active" && req.body.status !== "suspended") {
      return res.status(400).json({ message: "Status must be active or suspended." });
    }

    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: "Company not found." });
    }

    company.status = req.body.status;
    await company.save();
    res.status(200).json(company);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.delete("/:id", adminOnly, validateObjectId, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: "Company not found." });
    }

    company.status = "archived";
    await company.save();
    res.status(200).json({ message: "Company archived." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.post("/:id/select", adminOnly, validateObjectId, async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: "Company not found." });
    }
    if (company.status !== "active") {
      return res.status(400).json({ message: "Only active companies can be selected." });
    }

    const payload = {
      username: req.user.username,
      _id: req.user._id,
      selected_company_id: company._id
    };

    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" });

    res.status(200).json({ accessToken, company });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;