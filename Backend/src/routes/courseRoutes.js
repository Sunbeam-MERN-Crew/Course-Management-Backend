const express = require("express");
const router = express.Router();

const {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
} = require("../controllers/courseController");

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