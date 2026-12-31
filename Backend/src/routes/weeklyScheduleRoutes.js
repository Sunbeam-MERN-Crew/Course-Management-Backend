const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
  createWeeklySchedule,
  getAllWeeklySchedules,
  getWeeklyScheduleById,
  updateWeeklySchedule,
  deleteWeeklySchedule,
} = require("../controllers/weeklyScheduleController");

// Only ADMIN manages weekly plans
router.use(authenticate);
router.use(authorize("ADMIN"));

router.post("/", createWeeklySchedule);
router.get("/", getAllWeeklySchedules);
router.get("/:id", getWeeklyScheduleById);
router.put("/:id", updateWeeklySchedule);
router.delete("/:id", deleteWeeklySchedule);

module.exports = router;
