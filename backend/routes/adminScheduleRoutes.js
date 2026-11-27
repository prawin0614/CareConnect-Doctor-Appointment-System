const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  deleteSchedule,
  getSchedule,
  listSchedules,
  updateSchedule,
} = require("../controllers/adminAvailabilityController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", listSchedules);
router.get("/:availabilityId", getSchedule);
router.patch("/:availabilityId", updateSchedule);
router.delete("/:availabilityId", deleteSchedule);

module.exports = router;
