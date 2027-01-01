// STAFF DASHBOARD API ROUTES

const express = require("express");
const router = express.Router();
const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
    getStaffDashboard
} = require("../controllers/staffDashController");

router.get("/",authenticate,authorize("ADMIN", "STAFF"),getStaffDashboard);

module.exports = router;

