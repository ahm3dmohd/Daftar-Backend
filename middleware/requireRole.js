function requireRole(...allowedRoles) {
  // usage: requireRole("inventory_manager", "inventory_employee")
  return (req, res, next) => {
    // platform admin can do everything
    if (req.user.is_superuser) {
      return next();
    }

    const role = req.user.role;

    if (!role || !role.is_active) {
      return res.status(403).json({ message: "Your role is not active." });
    }

    if (!allowedRoles.includes(role.code)) {
      return res.status(403).json({ message: "You are not allowed to do this." });
    }

    next();
  };
}

module.exports = requireRole;
