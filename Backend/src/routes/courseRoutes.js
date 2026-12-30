const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
} = require("../controllers/courseController");

// Apply authentication to all course routes
router.use(authenticate);

// Create a new course - ADMIN only
router.post("/", authorize("ADMIN"), createCourse);

// Fetch all courses - ADMIN and STAFF
router.get("/", authorize("ADMIN", "STAFF"), getAllCourses);

// Fetch course by ID - ADMIN and STAFF
router.get("/:id", authorize("ADMIN", "STAFF"), getCourseById);

// Update course details - ADMIN only
router.put("/:id", authorize("ADMIN"), updateCourse);

// Delete/deactivate course - ADMIN only
router.delete("/:id", authorize("ADMIN"), deleteCourse);

module.exports = router;
