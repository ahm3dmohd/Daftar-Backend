function requirePosAccess(req, res, next) {
  // POS is only for cashiers and cashier managers (and the platform admin)
  const posRoles = ["cashier", "cashier_manager"];

  if (!req.user.is_superuser) {
    const role = req.user.role;

    if (!role || !role.is_active || !posRoles.includes(role.code)) {
      return res.status(403).json({ message: "Your role cannot use the POS." });
    }
  }

  // every POS user, admin included, needs POS turned on in their account
  if (!req.user.POS_enabled) {
    return res.status(403).json({ message: "POS access is not enabled for you." });
  }

  next();
}

module.exports = requirePosAccess;
