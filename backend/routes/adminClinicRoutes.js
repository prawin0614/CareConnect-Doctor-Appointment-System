const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const {
  deactivateClinic,
  listClinics,
  updateClinic,
} = require("../controllers/clinicController");

const router = express.Router();

router.use(authMiddleware, roleMiddleware("admin"));
router.get("/", listClinics);
router.patch("/:clinicId", updateClinic);
router.patch("/:clinicId/deactivate", deactivateClinic);

module.exports = router;
