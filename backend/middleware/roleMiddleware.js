function roleMiddleware(...allowedRoles) {
  const validConfiguration =
    allowedRoles.length > 0 &&
    allowedRoles.every(
      (role) => typeof role === "string" && role.trim().length > 0,
    );

  return (req, res, next) => {
    if (!validConfiguration) {
      return res.status(500).json({
        message: "Unable to authorize.",
      });
    }

    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Forbidden.",
      });
    }

    return next();
  };
}

module.exports = roleMiddleware;
