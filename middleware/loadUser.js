// middleware/loadUser.js
// Runs AFTER verifyToken.
// verifyToken only gives us { _id, username } from the token.
// Here we load the real user from the database on every request,
// so if an admin deactivates someone, they are blocked right away.

const User = require("../models/User");

async function loadUser(req, res, next) {
  try {
    // find the user and bring their role and company with them
    const user = await User.findById(req.user._id)
      .populate("role")
      .populate("company_id");

    // user was deleted after the token was made
    if (!user) {
      return res.status(401).json({ message: "User not found." });
    }

    // user was deactivated
    if (!user.is_active) {
      return res.status(403).json({ message: "Your account is inactive." });
    }

    // replace the small token payload with the full user document
    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

module.exports = loadUser;
