// STAFF DASHBOARD API ROUTES

const express = require("express");
const router = express.Router();

const {
    getStaffDashboard
} = require("../controllers/staffDashController");

router.get("/", getStaffDashboard);

module.exports = router;

