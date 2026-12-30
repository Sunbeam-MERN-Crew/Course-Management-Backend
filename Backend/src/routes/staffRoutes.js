
const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");

const {
    addStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    activateStaff
} = require("../controllers/staffController");

// Protect all staff routes
router.use(authenticate);

// Staff Management APIs
router.post("/add", addStaff);
router.get("/all", getAllStaff);
router.get("/:staffId", getStaffById);
router.put("/update/:staffId", updateStaff);
router.delete("/deactivate/:staffId", deactivateStaff);
router.put("/activate/:staffId", activateStaff);

module.exports = router;
