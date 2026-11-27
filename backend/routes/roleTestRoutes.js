const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

function sendRoleAreaResponse(area) {
  return (req, res) => {
    res.status(200).json({
      message: `${area} access granted.`,
      user: {
        id: req.user.id,
        role: req.user.role,
      },
    });
  };
}

router.get(
  "/patient-area",
  authMiddleware,
  roleMiddleware("patient"),
  sendRoleAreaResponse("Patient area"),
);
router.get(
  "/doctor-area",
  authMiddleware,
  roleMiddleware("doctor"),
  sendRoleAreaResponse("Doctor area"),
);
router.get(
  "/admin-area",
  authMiddleware,
  roleMiddleware("admin"),
  sendRoleAreaResponse("Admin area"),
);

module.exports = router;
