const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { listNotifications } = require("../controllers/notificationController");

const router = express.Router();

router.get(
  "/",
  authMiddleware,
  roleMiddleware("patient"),
  listNotifications,
);

module.exports = router;
