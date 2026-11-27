const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  getPendingDoctors,
  updateDoctorVerification,
} = require("../controllers/adminDoctorController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/pending", getPendingDoctors);
router.patch("/:doctorId/verification", updateDoctorVerification);

module.exports = router;
