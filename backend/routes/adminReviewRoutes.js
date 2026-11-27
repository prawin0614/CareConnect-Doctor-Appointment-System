const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  listAdminReviews,
  moderateReview,
} = require("../controllers/reviewController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", listAdminReviews);
router.patch("/:reviewId/moderation", moderateReview);

module.exports = router;
