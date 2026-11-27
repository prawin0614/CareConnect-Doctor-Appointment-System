const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  createSpecialty,
  deactivateSpecialty,
  listSpecialties,
  updateSpecialty,
} = require("../controllers/specialtyController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", listSpecialties);
router.post("/", createSpecialty);
router.patch("/:specialtyId", updateSpecialty);
router.patch("/:specialtyId/deactivate", deactivateSpecialty);

module.exports = router;
