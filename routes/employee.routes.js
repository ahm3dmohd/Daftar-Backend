const router = require("express").Router();
const bcrypt = require("bcrypt");
const User = require("../models/User");
const Role = require("../models/Role");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const requireCompany = require("../middleware/requireCompany");
const requireRole = require("../middleware/requireRole");
const validateObjectId = require("../middleware/validateObjectId");

router.use(verifyToken, loadUser, requireCompany, requireRole("cashier_manager", "inventory_manager"));

const staffOf = {
  cashier_manager: "cashier",
  inventory_manager: "inventory_employee"
};

async function employeeFilter(req) {
  const filter = { company_id: req.companyId };

  if (!req.user.is_superuser) {
    const staffRole = await Role.findOne({ company_id: req.companyId, code: staffOf[req.user.role.code] });
    filter.role = staffRole._id;
  }

  return filter;
}
router.get("/", async (req, res) => {
  try {
    const filter = await employeeFilter(req);
    const employees = await User.find(filter).populate("role").sort({ first_name: 1 });
    res.status(200).json(employees);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

router.get("/:id", validateObjectId, async (req, res) => {
  try {
    const filter = await employeeFilter(req);
    filter._id = req.params.id;

    const employee = await User.findOne(filter).populate("role");
    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }
    res.status(200).json(employee);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});
router.post("/", requireRole(), async (req, res) => {
  try {
    if (!req.body.password || req.body.password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const role = await Role.findOne({ _id: req.body.role, company_id: req.companyId });
    if (!role) {
      return res.status(400).json({ message: "Role not found in this company." });
    }

    const employee = await User.create({
      company_id: req.companyId,
      role: role._id,
      username: req.body.username,
      hashedPassword: await bcrypt.hash(req.body.password, 12),
      first_name: req.body.first_name,
      last_name: req.body.last_name,
      email: req.body.email,
      pos_enabled: req.body.pos_enabled
    });

    res.status(201).json(employee);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});
router.patch("/:id", validateObjectId, requireRole(), async (req, res) => {
  try {
    const employee = await User.findOne({ _id: req.params.id, company_id: req.companyId });
    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }

    if (req.body.role) {
      const role = await Role.findOne({ _id: req.body.role, company_id: req.companyId });
      if (!role) {
        return res.status(400).json({ message: "Role not found in this company." });
      }
      employee.role = role._id;
    }

    if (req.body.username) employee.username = req.body.username;
    if (req.body.first_name) employee.first_name = req.body.first_name;
    if (req.body.last_name) employee.last_name = req.body.last_name;
    if (req.body.email) employee.email = req.body.email;
    if (req.body.pos_enabled !== undefined) employee.pos_enabled = req.body.pos_enabled;

    await employee.save();
    res.status(200).json(employee);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.patch("/:id/status", validateObjectId, async (req, res) => {
  try {
    if (typeof req.body.is_active !== "boolean") {
      return res.status(400).json({ message: "is_active must be true or false." });
    }

    const filter = await employeeFilter(req);
    filter._id = req.params.id;

    const employee = await User.findOne(filter);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found." });
    }

    employee.is_active = req.body.is_active;
    await employee.save();
    res.status(200).json(employee);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;