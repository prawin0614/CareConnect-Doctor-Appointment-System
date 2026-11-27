const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  createClinic,
  getClinic,
  listActiveClinics,
} = require("../controllers/clinicController");

const router = express.Router();

router.post("/", authMiddleware, roleMiddleware("admin"), createClinic);
router.get("/", listActiveClinics);
router.get("/:clinicId", getClinic);

module.exports = router;
