
const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
    addStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    activateStaff
} = require("../controllers/staffController");

// Protect all staff routes — ADMIN only
router.use(authenticate);
router.use(authorize("ADMIN"));

// Staff Management APIs
router.post("/add", addStaff);
router.get("/all", getAllStaff);
router.get("/:staffId", getStaffById);
router.put("/update/:staffId", updateStaff);
router.delete("/deactivate/:staffId", deactivateStaff);
router.put("/activate/:staffId", activateStaff);

module.exports = router;
