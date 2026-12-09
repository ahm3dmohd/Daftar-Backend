const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  try {
    // header looks like "Bearer <token>"
    const token = req.headers.authorization.split(' ')[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token.' });
  }
}

module.exports = verifyToken;
