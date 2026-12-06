const User = require("../models/User");

async function loadUser(req, res, next) {
  try {
    // verifyToken only gives us _id and username, so get the full user from the DB
    const user = await User.findById(req.user._id)
      .populate("role")
      .populate("company_id");

    // user was deleted after the token was made
    if (!user) {
      return res.status(401).json({ message: "User not found." });
    }

    // user was deactivated, block them right away
    if (!user.is_active) {
      return res.status(403).json({ message: "Your account is inactive." });
    }

    // keep the company the admin picked before we replace req.user
    req.selectedCompanyId = req.user.selected_company_id;

    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

module.exports = loadUser;
