const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
  createSchedule,
  getAllSchedules,
  getScheduleById,
  updateSchedule,
  cancelSchedule,
} = require("../controllers/dailyScheduleController");

router.use(authenticate);

// Create schedule — ADMIN only
router.post("/", authorize("ADMIN"), createSchedule);

// View all / assigned schedules — ADMIN and STAFF
router.get("/", authorize("ADMIN", "STAFF"), getAllSchedules);

// View schedule by ID — ADMIN and STAFF
router.get("/:id", authorize("ADMIN", "STAFF"), getScheduleById);

// Update schedule — ADMIN only
router.put("/:id", authorize("ADMIN"), updateSchedule);

// Cancel schedule — ADMIN only
router.patch("/:id/cancel", authorize("ADMIN"), cancelSchedule);

module.exports = router;
