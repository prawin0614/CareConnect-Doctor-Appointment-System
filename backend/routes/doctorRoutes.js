const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const doctorPhotoUpload = require("../middleware/doctorPhotoUpload");
const {
  createDoctorProfile,
  getMyDoctorProfile,
  listDoctors,
  getDoctorDetails,
  getDoctorSlots,
  updateMyDoctorProfile,
  uploadMyDoctorPhoto,
} = require("../controllers/doctorController");
const {
  createAvailability,
  getAvailability,
  updateAvailability,
  deleteAvailability,
} = require("../controllers/availabilityController");

const router = express.Router();

router.get("/", listDoctors);
router.post(
  "/profile",
  authMiddleware,
  roleMiddleware("doctor"),
  createDoctorProfile,
);
router.get(
  "/profile",
  authMiddleware,
  roleMiddleware("doctor"),
  getMyDoctorProfile,
);
router.patch(
  "/profile",
  authMiddleware,
  roleMiddleware("doctor"),
  updateMyDoctorProfile,
);
router.post(
  "/profile/photo",
  authMiddleware,
  roleMiddleware("doctor"),
  doctorPhotoUpload,
  uploadMyDoctorPhoto,
);

router.post("/availability", authMiddleware, roleMiddleware("doctor"), createAvailability);
router.get("/availability", authMiddleware, roleMiddleware("doctor"), getAvailability);
router.patch(
  "/availability/:availabilityId",
  authMiddleware,
  roleMiddleware("doctor"),
  updateAvailability,
);
router.delete(
  "/availability/:availabilityId",
  authMiddleware,
  roleMiddleware("doctor"),
  deleteAvailability,
);
router.get("/:doctorId/slots", getDoctorSlots);
router.get("/:doctorId", getDoctorDetails);

module.exports = router;
