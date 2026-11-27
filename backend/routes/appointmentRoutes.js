const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  createAppointment,
  cancelAppointment,
  getAppointmentDetails,
  listAppointments,
  rescheduleAppointment,
  updateDoctorAppointmentStatus,
} = require("../controllers/appointmentController");

const router = express.Router();

router.post("/", authMiddleware, roleMiddleware("patient"), createAppointment);
router.get(
  "/",
  authMiddleware,
  roleMiddleware("patient", "doctor", "admin"),
  listAppointments,
);
router.get(
  "/:appointmentId",
  authMiddleware,
  roleMiddleware("patient", "doctor", "admin"),
  getAppointmentDetails,
);
router.patch(
  "/:appointmentId/cancel",
  authMiddleware,
  roleMiddleware("patient", "doctor", "admin"),
  cancelAppointment,
);
router.patch(
  "/:appointmentId/reschedule",
  authMiddleware,
  roleMiddleware("patient"),
  rescheduleAppointment,
);
router.patch(
  "/:appointmentId/status",
  authMiddleware,
  roleMiddleware("doctor"),
  updateDoctorAppointmentStatus,
);

module.exports = router;
