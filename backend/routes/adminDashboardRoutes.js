const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { getDashboardSummary } = require("../controllers/adminDashboardController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", getDashboardSummary);

module.exports = router;
