const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

// Validate positive integer IDs
const isValidId = (id) => {
  return (
    (typeof id === "number" || typeof id === "string") &&
    id !== "" &&
    Number.isInteger(Number(id)) &&
    Number(id) > 0
  );
};

// Validate YYYY-MM-DD dates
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

// Validate HH:MM:SS time format
const isValidTime = (time) => {
  return (
    typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)
  );
};


const createSchedule = async (req, res) => {
  try {
    const {
      module_id,
      staff_id,
      created_by,
      schedule_date,
      start_time,
      end_time,
      session_type,
      topic,
    } = req.body;

    // Validate required fields
    if (
      !isValidId(module_id) ||
      !isValidId(staff_id) ||
      !isValidId(created_by) ||
      !schedule_date ||
      !start_time ||
      !end_time ||
      !session_type
    ) {
      return res
        .status(400)
        .json(error("Please provide all required fields with valid values."));
    }

    // Validate date
    if (!isValidDate(schedule_date)) {
      return res
        .status(400)
        .json(error("Invalid schedule date. Use YYYY-MM-DD format."));
    }

    // Validate time
    if (!isValidTime(start_time) || !isValidTime(end_time)) {
      return res.status(400).json(error("Invalid time format. Use HH:MM:SS."));
    }

    if (end_time <= start_time) {
      return res
        .status(400)
        .json(error("End time must be later than start time."));
    }

    // Validate session type
    const validSessionTypes = ["LECTURE", "PRACTICAL", "LAB", "OTHER"];

    if (!validSessionTypes.includes(session_type)) {
      return res.status(400).json(error("Invalid session type."));
    }

    // Validate optional topic
    if (
      topic !== undefined &&
      topic !== null &&
      (typeof topic !== "string" || topic.length > 255)
    ) {
      return res
        .status(400)
        .json(error("Topic must be a string with at most 255 characters."));
    }

    // Insert schedule into database
    const sql = `
            INSERT INTO schedules (
                module_id,
                staff_id,
                created_by,
                schedule_date,
                start_time,
                end_time,
                session_type,
                topic
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

    const [result] = await db.execute(sql, [
      module_id,
      staff_id,
      created_by,
      schedule_date,
      start_time,
      end_time,
      session_type,
      topic || null,
    ]);

    return res.status(201).json(
      success({
        schedule_id: result.insertId,
        message: "Schedule created successfully.",
      }),
    );
  } catch (err) {
    // Handle database trigger errors
    if (err.code === "ER_SIGNAL_EXCEPTION") {
      const message = err.sqlMessage || "";

      if (message.toLowerCase().includes("overlap")) {
        return res.status(409).json(error(message));
      }

      return res.status(400).json(error(message));
    }

    // Handle foreign key errors
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res
        .status(400)
        .json(error("Invalid module, staff, or creator ID."));
    }

    // Handle check constraint errors
    if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
      return res.status(400).json(error("Invalid schedule data."));
    }

    // Log unexpected server errors only
    console.error("Create Schedule Error:", err);

    return res
      .status(500)
      .json(error("Internal server error while creating schedule."));
  }

};

const getScheduleById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate schedule ID
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid schedule ID."));
    }

    const sql = `
            SELECT
                s.schedule_id,
                s.module_id,
                m.module_name,
                m.course_id,
                c.course_name,
                s.staff_id,
                staff.full_name AS staff_name,
                s.created_by,
                creator.full_name AS created_by_name,
                s.schedule_date,
                s.start_time,
                s.end_time,
                s.session_type,
                s.topic,
                s.status,
                s.created_at,
                s.updated_at
            FROM schedules s
            INNER JOIN modules m
                ON s.module_id = m.module_id
            INNER JOIN courses c
                ON m.course_id = c.course_id
            INNER JOIN users staff
                ON s.staff_id = staff.user_id
            INNER JOIN users creator
                ON s.created_by = creator.user_id
            WHERE s.schedule_id = ?
        `;

    const [schedules] = await db.execute(sql, [id]);

    // Check whether schedule exists
    if (schedules.length === 0) {
      return res.status(404).json(error("Schedule not found."));
    }

    return res.status(200).json(success(schedules[0]));
  } catch (err) {
    console.error("Get Schedule By ID Error:", err);
    return res
      .status(500)
      .json(error("Internal server error while fetching schedule."));
  }
};


const updateSchedule = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      module_id,
      staff_id,
      created_by,
      schedule_date,
      start_time,
      end_time,
      session_type,
      topic,
    } = req.body;

    // 1. Validate schedule ID
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid schedule ID."));
    }

    // 2. Check whether schedule exists
    const [existingSchedule] = await db.execute(
      "SELECT schedule_id FROM schedules WHERE schedule_id = ?",
      [id],
    );

    if (existingSchedule.length === 0) {
      return res.status(404).json(error("Schedule not found."));
    }

    // 3. Validate required fields
    if (
      module_id === undefined ||
      staff_id === undefined ||
      created_by === undefined ||
      !schedule_date ||
      !start_time ||
      !end_time ||
      !session_type
    ) {
      return res
        .status(400)
        .json(error("All schedule fields except topic are required."));
    }

    // 4. Validate IDs
    if (
      !isValidId(module_id) ||
      !isValidId(staff_id) ||
      !isValidId(created_by)
    ) {
      return res
        .status(400)
        .json(
          error(
            "Module ID, staff ID, and creator ID must be positive integers.",
          ),
        );
    }

    // 5. Validate date and time formats
    if (!isValidDate(schedule_date)) {
      return res
        .status(400)
        .json(error("Invalid schedule date. Use YYYY-MM-DD format."));
    }

    if (!isValidTime(start_time) || !isValidTime(end_time)) {
      return res
        .status(400)
        .json(error("Invalid time format. Use HH:MM:SS format."));
    }

    // 6. Validate time range
    if (end_time <= start_time) {
      return res
        .status(400)
        .json(error("End time must be later than start time."));
    }

    // 7. Validate session type
    const validSessionTypes = ["LECTURE", "PRACTICAL", "LAB", "OTHER"];

    if (!validSessionTypes.includes(session_type)) {
      return res.status(400).json(error("Invalid session type."));
    }

    // 8. Validate optional topic
    if (
      topic !== undefined &&
      topic !== null &&
      (typeof topic !== "string" || topic.length > 255)
    ) {
      return res
        .status(400)
        .json(
          error("Topic must be a string with a maximum of 255 characters."),
        );
    }

    // 9. Update schedule
    const sql = `
            UPDATE schedules
            SET
                module_id = ?,
                staff_id = ?,
                created_by = ?,
                schedule_date = ?,
                start_time = ?,
                end_time = ?,
                session_type = ?,
                topic = ?
            WHERE schedule_id = ?
        `;

    await db.execute(sql, [
      module_id,
      staff_id,
      created_by,
      schedule_date,
      start_time,
      end_time,
      session_type,
      topic || null,
      id,
    ]);

    return res.status(200).json(
      success({
        schedule_id: Number(id),
        message: "Schedule updated successfully.",
      }),
    );
  } catch (err) {
    // Handle database trigger errors
    if (err.code === "ER_SIGNAL_EXCEPTION") {
      const message = err.sqlMessage || "";

      if (message.toLowerCase().includes("overlap")) {
        return res.status(409).json(error(message));
      }

      return res.status(400).json(error(message));
    }

    // Handle foreign key errors
    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res
        .status(400)
        .json(error("Invalid module, staff, or creator ID."));
    }

    // Handle check constraint errors
    if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
      return res.status(400).json(error("Invalid schedule data."));
    }

    console.error("Update Schedule Error:", err);

    return res
      .status(500)
      .json(error("Internal server error while updating schedule."));
  }
};


const cancelSchedule = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Validate schedule ID
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid schedule ID."));
    }

    // 2. Check whether schedule exists
    const [schedules] = await db.execute(
      "SELECT schedule_id, status FROM schedules WHERE schedule_id = ?",
      [id],
    );

    if (schedules.length === 0) {
      return res.status(404).json(error("Schedule not found."));
    }

    // 3. Check whether schedule is already cancelled
    if (schedules[0].status === "CANCELLED") {
      return res.status(400).json(error("Schedule is already cancelled."));
    }

    // 4. Update schedule status
    await db.execute(
      "UPDATE schedules SET status = 'CANCELLED' WHERE schedule_id = ?",
      [id],
    );

    return res.status(200).json(
      success({
        schedule_id: Number(id),
        message: "Schedule cancelled successfully.",
      }),
    );
  } catch (err) {
    console.error("Cancel Schedule Error:", err);

    return res
      .status(500)
      .json(error("Internal server error while cancelling schedule."));
  }
};


const getAllSchedules = async (req, res) => {
  try {
    const sql = `
            SELECT
                s.schedule_id,
                s.module_id,
                m.module_name,
                m.course_id,
                c.course_name,
                s.staff_id,
                staff.full_name AS staff_name,
                s.created_by,
                creator.full_name AS created_by_name,
                s.schedule_date,
                s.start_time,
                s.end_time,
                s.session_type,
                s.topic,
                s.status,
                s.created_at,
                s.updated_at
            FROM schedules s
            INNER JOIN modules m
                ON s.module_id = m.module_id
            INNER JOIN courses c
                ON m.course_id = c.course_id
            INNER JOIN users staff
                ON s.staff_id = staff.user_id
            INNER JOIN users creator
                ON s.created_by = creator.user_id
            ORDER BY
                s.schedule_date ASC,
                s.start_time ASC
        `;

    const [schedules] = await db.execute(sql);

    return res.status(200).json(success(schedules));
  } catch (err) {
    console.error("Get All Schedules Error:", err);

    return res
      .status(500)
      .json(error("Internal server error while fetching schedules."));
  }
};



module.exports = {
  createSchedule,
  getAllSchedules,
  getScheduleById,
  updateSchedule,
  cancelSchedule,
};