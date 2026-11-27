const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/profile", authMiddleware, (req, res) => {
  res.status(200).json({
    message: "Profile retrieved successfully.",
    user: {
      id: req.user.id,
      role: req.user.role,
    },
  });
});

module.exports = router;
