const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

// Allowed course statuses
const COURSE_STATUSES = [
  "PLANNED",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
];

// Helper: Validate course ID
const isValidId = (id) => {
  return /^\d+$/.test(id) && Number(id) > 0;
};

// Helper: Validate date format and actual calendar date
const isValidDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date
  );
};

// 1. CREATE COURSE
const createCourse = async (req, res) => {
  try {
    const {
      course_name,
      description,
      start_date,
      end_date,
      total_planned_hours,
      status,
    } = req.body;

    // Validate required fields
    if (
    typeof course_name !== "string" ||
    !course_name.trim() ||
    !start_date ||
    !end_date ||
    total_planned_hours === undefined
    ) {
      return res
        .status(400)
        .json(error("Please provide all required course details"));
    }

    // Validate course name
    if (typeof course_name !== "string" || course_name.trim().length > 150) {
      return res.status(400).json(error("Invalid course name"));
    }

    // Validate dates
    if (!isValidDate(start_date) || !isValidDate(end_date)) {
      return res.status(400).json(error("Invalid date format. Use YYYY-MM-DD"));
    }

    if (end_date < start_date) {
      return res
        .status(400)
        .json(error("End date cannot be earlier than start date"));
    }

    // Validate planned hours
    if (
      !Number.isFinite(Number(total_planned_hours)) ||
      Number(total_planned_hours) <= 0
    ) {
      return res.status(400).json(error("Planned hours must be greater than 0"));
    }

    // Validate status
    const courseStatus = status || "PLANNED";

    if (!COURSE_STATUSES.includes(courseStatus)) {
      return res.status(400).json(error("Invalid course status"));
    }

    const sql = `
      INSERT INTO courses
      (
        course_name,
        description,
        start_date,
        end_date,
        total_planned_hours,
        status
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    const [result] = await db.execute(sql, [
      course_name.trim(),
      description ?? null,
      start_date,
      end_date,
      Number(total_planned_hours),
      courseStatus,
    ]);

    return res
      .status(201)
      .json(success({ course_id: result.insertId }));
  } catch (err) {
    console.error("Create Course Error:", err);
    return res.status(500).json(error("Error creating course"));
  }
};

// 2. GET ALL COURSES
const getAllCourses = async (req, res) => {
  try {
    const sql = `
      SELECT
        course_id,
        course_name,
        description,
        start_date,
        end_date,
        total_planned_hours,
        status,
        created_at,
        updated_at
      FROM courses
      ORDER BY created_at DESC
    `;

    const [rows] = await db.execute(sql);

    return res.status(200).json(success(rows));
  } catch (err) {
    console.error("Get All Courses Error:", err);
    return res.status(500).json(error("Error fetching courses"));
  }
};

// 3. GET COURSE BY ID
const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid course ID"));
    }

    const sql = `
      SELECT
        course_id,
        course_name,
        description,
        start_date,
        end_date,
        total_planned_hours,
        status,
        created_at,
        updated_at
      FROM courses
      WHERE course_id = ?
    `;

    const [rows] = await db.execute(sql, [id]);

    if (rows.length === 0) {
      return res.status(404).json(error("Course not found"));
    }

    return res.status(200).json(success(rows[0]));
  } catch (err) {
    console.error("Get Course By ID Error:", err);
    return res.status(500).json(error("Error fetching course"));
  }
};

// 4. UPDATE COURSE
const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      course_name,
      description,
      start_date,
      end_date,
      total_planned_hours,
      status,
    } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid course ID"));
    }

    // Validate required fields
    if (
    typeof course_name !== "string" ||
    !course_name.trim() ||
    !start_date ||
    !end_date ||
    total_planned_hours === undefined
    ) {
      return res
        .status(400)
        .json(error("Please provide all required course details"));
    }

    if (typeof course_name !== "string" || course_name.trim().length > 150) {
      return res.status(400).json(error("Invalid course name"));
    }

    if (!isValidDate(start_date) || !isValidDate(end_date)) {
      return res.status(400).json(error("Invalid date format. Use YYYY-MM-DD"));
    }

    if (end_date < start_date) {
      return res
        .status(400)
        .json(error("End date cannot be earlier than start date"));
    }

    if (
      !Number.isFinite(Number(total_planned_hours)) ||
      Number(total_planned_hours) <= 0
    ) {
      return res.status(400).json(error("Planned hours must be greater than 0"));
    }

    if (!COURSE_STATUSES.includes(status)) {
      return res.status(400).json(error("Invalid course status"));
    }

    const sql = `
      UPDATE courses
      SET
        course_name = ?,
        description = ?,
        start_date = ?,
        end_date = ?,
        total_planned_hours = ?,
        status = ?
      WHERE course_id = ?
    `;

    const [result] = await db.execute(sql, [
      course_name.trim(),
      description ?? null,
      start_date,
      end_date,
      Number(total_planned_hours),
      status,
      id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json(error("Course not found"));
    }

    return res
      .status(200)
      .json(success({ message: "Course updated successfully" }));
  } catch (err) {
    console.error("Update Course Error:", err);
    return res.status(500).json(error("Error updating course"));
  }
};

// 5. DELETE COURSE
const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid course ID"));
    }

    const sql = `
      DELETE FROM courses
      WHERE course_id = ?
    `;

    const [result] = await db.execute(sql, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json(error("Course not found"));
    }

    return res
      .status(200)
      .json(success({ message: "Course deleted successfully" }));
  } catch (err) {
    console.error("Delete Course Error:", err);

    // A course cannot be deleted if dependent records exist
    if (
      err.code === "ER_ROW_IS_REFERENCED_2" ||
      err.code === "ER_ROW_IS_REFERENCED"
    ) {
      return res
        .status(409)
        .json(error("Cannot delete course because dependent records exist"));
    }

    return res.status(500).json(error("Error deleting course"));
  }
};

module.exports = {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
};