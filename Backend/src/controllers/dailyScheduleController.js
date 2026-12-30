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

// Normalize staff_ids (array) or single staff_id into a deduplicated array of positive integers
const parseStaffIds = (staff_id, staff_ids) => {
  if (staff_ids !== undefined) {
    if (!Array.isArray(staff_ids) || staff_ids.length === 0) {
      return null;
    }
    if (!staff_ids.every(isValidId)) {
      return null;
    }
    return [...new Set(staff_ids.map(Number))];
  }

  if (isValidId(staff_id)) {
    return [Number(staff_id)];
  }

  return null;
};

// Validate that all assigned staff exist and are ACTIVE STAFF users
const validateActiveStaff = async (conn, staffIds) => {
  const placeholders = staffIds.map(() => "?").join(", ");
  const [rows] = await conn.query(
    `SELECT user_id FROM users WHERE user_id IN (${placeholders}) AND role = 'STAFF' AND status = 'ACTIVE'`,
    staffIds,
  );
  return rows.length === staffIds.length;
};

// Check overlapping non-cancelled schedules for any of the assigned staff
const hasStaffOverlap = async (
  conn,
  staffIds,
  scheduleDate,
  startTime,
  endTime,
  excludeScheduleId = null,
) => {
  const placeholders = staffIds.map(() => "?").join(", ");
  const params = [
    ...staffIds,
    ...staffIds,
    scheduleDate,
    startTime,
    endTime,
  ];

  let excludeClause = "";
  if (excludeScheduleId !== null) {
    excludeClause = "AND s.schedule_id <> ?";
    params.push(excludeScheduleId);
  }

  const [overlaps] = await conn.query(
    `
      SELECT DISTINCT s.schedule_id
      FROM schedules s
      LEFT JOIN schedule_staff ss
        ON s.schedule_id = ss.schedule_id
      WHERE (ss.staff_id IN (${placeholders}) OR s.staff_id IN (${placeholders}))
        AND s.schedule_date = ?
        AND s.status <> 'CANCELLED'
        AND ? < s.end_time
        AND ? > s.start_time
        ${excludeClause}
      LIMIT 1
    `,
    params,
  );

  return overlaps.length > 0;
};

// Attach assigned_staff array to a list of schedule rows
const attachAssignedStaff = async (schedules) => {
  if (schedules.length === 0) {
    return schedules;
  }

  const scheduleIds = schedules.map((s) => s.schedule_id);
  const placeholders = scheduleIds.map(() => "?").join(", ");

  const [staffRows] = await db.query(
    `
      SELECT
        ss.schedule_id,
        u.user_id AS staff_id,
        u.full_name,
        u.email,
        u.designation
      FROM schedule_staff ss
      INNER JOIN users u
        ON ss.staff_id = u.user_id
      WHERE ss.schedule_id IN (${placeholders})
      ORDER BY u.full_name ASC
    `,
    scheduleIds,
  );

  const staffBySchedule = new Map();
  for (const row of staffRows) {
    if (!staffBySchedule.has(row.schedule_id)) {
      staffBySchedule.set(row.schedule_id, []);
    }
    staffBySchedule.get(row.schedule_id).push({
      staff_id: row.staff_id,
      full_name: row.full_name,
      email: row.email,
      designation: row.designation,
    });
  }

  return schedules.map((schedule) => ({
    ...schedule,
    assigned_staff: staffBySchedule.get(schedule.schedule_id) || [],
  }));
};

// Map MySQL trigger/constraint errors to HTTP responses
const handleScheduleDbError = (err, res, fallbackMessage) => {
  if (err.code === "ER_SIGNAL_EXCEPTION") {
    const message = err.sqlMessage || "";

    if (message.toLowerCase().includes("overlap")) {
      return res.status(409).json(error(message));
    }

    return res.status(400).json(error(message));
  }

  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    return res
      .status(400)
      .json(error("Invalid module, staff, or creator ID."));
  }

  if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
    return res.status(400).json(error("Invalid schedule data."));
  }

  console.error(fallbackMessage, err);
  return res.status(500).json(error(fallbackMessage));
};

const createSchedule = async (req, res) => {
  let conn;
  try {
    const {
      module_id,
      staff_id,
      staff_ids,
      created_by,
      schedule_date,
      start_time,
      end_time,
      session_type,
      topic,
    } = req.body;

    const creatorId = created_by !== undefined ? created_by : req.user?.user_id;
    const assignedStaffIds = parseStaffIds(staff_id, staff_ids);

    // Validate required fields
    if (
      !isValidId(module_id) ||
      !assignedStaffIds ||
      !isValidId(creatorId) ||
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

    conn = await db.getConnection();
    await conn.beginTransaction();

    // Validate all assigned staff are ACTIVE STAFF users
    const allStaffValid = await validateActiveStaff(conn, assignedStaffIds);
    if (!allStaffValid) {
      await conn.rollback();
      return res
        .status(400)
        .json(error("All assigned users must be ACTIVE STAFF members."));
    }

    // Check overlaps for every assigned staff member
    const overlap = await hasStaffOverlap(
      conn,
      assignedStaffIds,
      schedule_date,
      start_time,
      end_time,
    );
    if (overlap) {
      await conn.rollback();
      return res
        .status(409)
        .json(
          error(
            "One or more assigned staff members already have an overlapping schedule on this date.",
          ),
        );
    }

    const primaryStaffId = assignedStaffIds[0];

    // Insert schedule into schedules (keep schedules.staff_id populated during transition)
    const [result] = await conn.execute(
      `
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
      `,
      [
        module_id,
        primaryStaffId,
        creatorId,
        schedule_date,
        start_time,
        end_time,
        session_type,
        topic || null,
      ],
    );

    const scheduleId = result.insertId;

    // Insert staff assignments into schedule_staff
    const staffValues = assignedStaffIds.map((sid) => [scheduleId, sid]);
    await conn.query(
      "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES ?",
      [staffValues],
    );

    await conn.commit();

    return res.status(201).json(
      success({
        schedule_id: scheduleId,
        staff_ids: assignedStaffIds,
        message: "Schedule created successfully.",
      }),
    );
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    return handleScheduleDbError(
      err,
      res,
      "Internal server error while creating schedule.",
    );
  } finally {
    if (conn) {
      conn.release();
    }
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
        s.weekly_schedule_id,
        s.weekly_session_id,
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

    if (schedules.length === 0) {
      return res.status(404).json(error("Schedule not found."));
    }

    // STAFF ownership validation
    if (req.user?.role === "STAFF") {
      const [assignment] = await db.execute(
        `
          SELECT 1
          FROM schedules s
          LEFT JOIN schedule_staff ss
            ON s.schedule_id = ss.schedule_id AND ss.staff_id = ?
          WHERE s.schedule_id = ?
            AND (ss.staff_id IS NOT NULL OR s.staff_id = ?)
          LIMIT 1
        `,
        [req.user.user_id, id, req.user.user_id],
      );

      if (assignment.length === 0) {
        return res
          .status(403)
          .json(error("You do not have permission to view this schedule."));
      }
    }

    const [enrichedSchedule] = await attachAssignedStaff(schedules);

    return res.status(200).json(success(enrichedSchedule));
  } catch (err) {
    console.error("Get Schedule By ID Error:", err);
    return res
      .status(500)
      .json(error("Internal server error while fetching schedule."));
  }
};

const updateSchedule = async (req, res) => {
  let conn;
  try {
    const { id } = req.params;

    const {
      module_id,
      staff_id,
      staff_ids,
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
      "SELECT schedule_id, created_by FROM schedules WHERE schedule_id = ?",
      [id],
    );

    if (existingSchedule.length === 0) {
      return res.status(404).json(error("Schedule not found."));
    }

    const creatorId =
      created_by !== undefined ? created_by : existingSchedule[0].created_by;
    const assignedStaffIds = parseStaffIds(staff_id, staff_ids);

    // 3. Validate required fields
    if (
      module_id === undefined ||
      !assignedStaffIds ||
      creatorId === undefined ||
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
    if (!isValidId(module_id) || !isValidId(creatorId)) {
      return res
        .status(400)
        .json(
          error(
            "Module ID, staff IDs, and creator ID must be positive integers.",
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

    conn = await db.getConnection();
    await conn.beginTransaction();

    // Validate all assigned staff are ACTIVE STAFF users
    const allStaffValid = await validateActiveStaff(conn, assignedStaffIds);
    if (!allStaffValid) {
      await conn.rollback();
      return res
        .status(400)
        .json(error("All assigned users must be ACTIVE STAFF members."));
    }

    // Check overlaps for every assigned staff member (excluding current schedule)
    const overlap = await hasStaffOverlap(
      conn,
      assignedStaffIds,
      schedule_date,
      start_time,
      end_time,
      Number(id),
    );
    if (overlap) {
      await conn.rollback();
      return res
        .status(409)
        .json(
          error(
            "One or more assigned staff members already have an overlapping schedule on this date.",
          ),
        );
    }

    const primaryStaffId = assignedStaffIds[0];

    // 9. Update schedule
    await conn.execute(
      `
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
      `,
      [
        module_id,
        primaryStaffId,
        creatorId,
        schedule_date,
        start_time,
        end_time,
        session_type,
        topic || null,
        id,
      ],
    );

    // Replace staff assignments in schedule_staff
    await conn.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [
      id,
    ]);
    const staffValues = assignedStaffIds.map((sid) => [Number(id), sid]);
    await conn.query(
      "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES ?",
      [staffValues],
    );

    await conn.commit();

    return res.status(200).json(
      success({
        schedule_id: Number(id),
        staff_ids: assignedStaffIds,
        message: "Schedule updated successfully.",
      }),
    );
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    return handleScheduleDbError(
      err,
      res,
      "Internal server error while updating schedule.",
    );
  } finally {
    if (conn) {
      conn.release();
    }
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
    const isStaff = req.user?.role === "STAFF";
    const params = [];
    let whereClause = "";

    if (isStaff) {
      whereClause = `
        WHERE EXISTS (
          SELECT 1
          FROM schedule_staff ss
          WHERE ss.schedule_id = s.schedule_id
            AND ss.staff_id = ?
        )
        OR s.staff_id = ?
      `;
      params.push(req.user.user_id, req.user.user_id);
    }

    const sql = `
      SELECT
        s.schedule_id,
        s.module_id,
        m.module_name,
        m.course_id,
        c.course_name,
        s.weekly_schedule_id,
        s.weekly_session_id,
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
      ${whereClause}
      ORDER BY
        s.schedule_date ASC,
        s.start_time ASC
    `;

    const [schedules] = await db.execute(sql, params);
    const enrichedSchedules = await attachAssignedStaff(schedules);

    return res.status(200).json(success(enrichedSchedules));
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
