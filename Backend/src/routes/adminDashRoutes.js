// ADMIN DASHBOARD API ROUTES



const express = require("express");
const router = express.Router();

const {
    getAdminDashboard
} = require("../controllers/adminDashController");

router.get("/", getAdminDashboard);

module.exports = router;

