const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authMiddleware(req, res, next) {
  const authorizationHeader = req.get("Authorization");
  const bearerMatch =
    typeof authorizationHeader === "string" &&
    authorizationHeader.match(/^Bearer\s+(\S+)$/i);

  if (!bearerMatch) {
    return res.status(401).json({
      message: "Unauthorized.",
    });
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return res.status(500).json({
      message: "Unable to authenticate.",
    });
  }

  let tokenPayload;
  try {
    tokenPayload = jwt.verify(bearerMatch[1], jwtSecret);
  } catch (error) {
    return res.status(401).json({
      message: "Unauthorized.",
    });
  }

  try {
    const user = await User.findById(tokenPayload.id)
      .select("_id role isActive")
      .lean();

    if (!user || user.isActive === false) {
      return res.status(401).json({
        message: "Unauthorized.",
      });
    }

    req.user = {
      id: user._id,
      role: user.role,
    };
    return next();
  } catch (error) {
    if (error?.name === "CastError") {
      return res.status(401).json({
        message: "Unauthorized.",
      });
    }

    return res.status(500).json({
      message: "Unable to authenticate.",
    });
  }
}

module.exports = authMiddleware;
