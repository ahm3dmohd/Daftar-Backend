const mongoose = require("mongoose");

function validateObjectId(req, res, next) {
  // check every id in the URL, like :id or :productId
  for (const key in req.params) {
    if (!mongoose.Types.ObjectId.isValid(req.params[key])) {
      return res.status(400).json({ message: `Invalid ${key}.` });
    }
  }

  next();
}

module.exports = validateObjectId;
