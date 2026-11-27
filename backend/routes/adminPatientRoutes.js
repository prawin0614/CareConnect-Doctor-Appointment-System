const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  getPatientDetails,
  listPatients,
  updatePatientStatus,
} = require("../controllers/adminPatientController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", listPatients);
router.get("/:patientId", getPatientDetails);
router.patch("/:patientId/status", updatePatientStatus);

module.exports = router;
