const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  createReview,
  listMyReviews,
} = require("../controllers/reviewController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("patient"));
router.post("/", createReview);
router.get("/mine", listMyReviews);

module.exports = router;
