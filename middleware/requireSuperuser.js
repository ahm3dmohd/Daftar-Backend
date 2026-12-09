function requireSuperuser(req, res, next) {
  // only the platform admin manages companies
  if (!req.user.is_superuser) {
    return res.status(403).json({ message: "Only the platform admin can do this." });
  }
  next();
}

module.exports = requireSuperuser;
