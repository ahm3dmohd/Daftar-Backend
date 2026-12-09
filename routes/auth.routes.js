const router = require("express").Router();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const Company = require("../models/Company");
const verifyToken = require("../middleware/verifyToken");
const loadUser = require("../middleware/loadUser");
const { authLimiter } = require("../middleware/rateLimiters");



router.post("/sign-in", authLimiter, async (req, res) => {
  try {
    const { company_id, username, password } = req.body;
    // only plain text is allowed, so nobody can send {"$ne": null} instead
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Username and password are required.",
      });
    }
    if (company_id && !mongoose.isValidObjectId(company_id)) {
      return res.status(400).json({ message: "Invalid company." });
    }

    let user;
    if (company_id) {
      user = await User.findOne({ company_id, username: username.toLowerCase().trim() });
    } else {
      user = await User.findOne({ username: username.toLowerCase().trim(), is_superuser: true });
    }
    if (!user || !user.is_active) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.hashedPassword,
    );
    if (!isPasswordCorrect) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    await User.updateOne({ _id: user._id }, { last_login: new Date() });

    const payload = { username: user.username, _id: user._id };


    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });
    return res.status(200).json({
      accessToken,
      user: {
        _id: user._id,
        username: user.username,
      },
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal Server Error",
    });
  }
});

router.get("/me", verifyToken, loadUser, async (req, res) => {
  try {
    let company = req.user.company_id;

    if (req.user.is_superuser && req.selectedCompanyId) {
      company = await Company.findById(req.selectedCompanyId);
    }

    res.status(200).json({ user: req.user, company });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
});

module.exports = router;
