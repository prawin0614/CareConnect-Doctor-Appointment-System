const express = require("express");
const {
  listActiveSpecialties,
} = require("../controllers/specialtyController");

const router = express.Router();

router.get("/", listActiveSpecialties);

module.exports = router;
