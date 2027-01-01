// ADMIN DASHBOARD API ROUTES



const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
    getAdminDashboard
} = require("../controllers/adminDashController");

router.get("/",authenticate, authorize("ADMIN"),getAdminDashboard);

module.exports = router;

