const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const {
  getCurrentUser,
  updatePatientProfile,
} = require("../controllers/userController");

const router = express.Router();

router.get("/me", authMiddleware, getCurrentUser);
router.patch("/me", authMiddleware, updatePatientProfile);

module.exports = router;
