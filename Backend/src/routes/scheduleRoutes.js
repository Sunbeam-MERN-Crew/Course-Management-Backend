const express = require("express");
const router = express.Router();

const {
  createSchedule,
  getAllSchedules,
  getScheduleById,
  updateSchedule,
  cancelSchedule,
} = require("../controllers/scheduleController");

// Creates a new schedule
router.post("/", createSchedule);

// Get all schedules
router.get("/", getAllSchedules);

// Get schedule by ID
router.get("/:id", getScheduleById);

// Update schedule details
router.put("/:id", updateSchedule);

// Cancel a schedule
router.patch("/:id/cancel", cancelSchedule);

module.exports = router;
