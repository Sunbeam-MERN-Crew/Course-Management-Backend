const express = require("express");
const router = express.Router();
const { authenticate } = require('../middlewares/authMiddleware');

const {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
} = require("../controllers/courseController");

// Apply authentication to all course routes
router.use(authenticate);

// Create a new course
router.post("/", createCourse);

// Fetch all courses
router.get("/", getAllCourses);

// Fetch course by ID
router.get("/:id", getCourseById);

// Update course details
router.put("/:id", updateCourse);

// Delete course
router.delete("/:id", deleteCourse);

module.exports = router;