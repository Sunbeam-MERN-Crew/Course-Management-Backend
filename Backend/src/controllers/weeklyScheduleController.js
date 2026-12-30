const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

const VALID_DAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

const DAY_INDEX_TO_NAME = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const VALID_SESSION_TYPES = ["LECTURE", "PRACTICAL", "LAB", "OTHER"];
const VALID_WEEKLY_STATUSES = ["ACTIVE", "CANCELLED"];

const isValidId = (id) => {
  return (
    (typeof id === "number" || typeof id === "string") &&
    id !== "" &&
    Number.isInteger(Number(id)) &&
    Number(id) > 0
  );
};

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

const toDateString = (value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
};

const isValidTime = (time) => {
  return (
    typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)
  );
};

// Generate all YYYY-MM-DD dates in [startDate, endDate] matching workingDays
const getMatchingDates = (startDate, endDate, workingDaysSet) => {
  const dates = [];
  const current = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  while (current <= end) {
    const dayName = DAY_INDEX_TO_NAME[current.getUTCDay()];
    if (workingDaysSet.has(dayName)) {
      dates.push(current.toISOString().slice(0, 10));
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
};

// Parse and validate weekly schedule payload; returns { error: string } or { data }
const validateWeeklyPayload = (body) => {
  const {
    course_id,
    module_id,
    start_date,
    end_date,
    working_days,
    sessions,
    status,
  } = body;

  if (!isValidId(module_id)) {
    return { error: "Valid module_id is required." };
  }

  if (course_id !== undefined && !isValidId(course_id)) {
    return { error: "course_id must be a positive integer." };
  }

  if (!isValidDate(start_date) || !isValidDate(end_date)) {
    return { error: "Invalid start_date or end_date. Use YYYY-MM-DD format." };
  }

  if (end_date < start_date) {
    return { error: "end_date cannot be earlier than start_date." };
  }

  if (status !== undefined && !VALID_WEEKLY_STATUSES.includes(status)) {
    return { error: "Invalid status. Allowed values: ACTIVE, CANCELLED." };
  }

  if (!Array.isArray(working_days) || working_days.length === 0) {
    return { error: "working_days must be a non-empty array." };
  }

  const normalizedDays = [];
  for (const day of working_days) {
    if (typeof day !== "string") {
      return { error: "Invalid working day value." };
    }
    const upper = day.trim().toUpperCase();
    if (!VALID_DAYS.includes(upper)) {
      return { error: `Invalid working day: ${day}.` };
    }
    if (!normalizedDays.includes(upper)) {
      normalizedDays.push(upper);
    }
  }

  if (!Array.isArray(sessions) || sessions.length === 0) {
    return { error: "sessions must be a non-empty array." };
  }

  const normalizedSessions = [];
  for (let i = 0; i < sessions.length; i++) {
    const s = sessions[i];
    if (!s || typeof s !== "object") {
      return { error: `Session at index ${i} must be an object.` };
    }

    if (!isValidTime(s.start_time) || !isValidTime(s.end_time)) {
      return {
        error: `Session ${i + 1}: Invalid time format. Use HH:MM:SS.`,
      };
    }

    if (s.end_time <= s.start_time) {
      return {
        error: `Session ${i + 1}: end_time must be later than start_time.`,
      };
    }

    if (!VALID_SESSION_TYPES.includes(s.session_type)) {
      return { error: `Session ${i + 1}: Invalid session_type.` };
    }

    if (
      s.topic !== undefined &&
      s.topic !== null &&
      (typeof s.topic !== "string" || s.topic.length > 255)
    ) {
      return {
        error: `Session ${i + 1}: topic must be a string with at most 255 characters.`,
      };
    }

    let staffIds = null;
    if (s.staff_ids !== undefined) {
      if (
        Array.isArray(s.staff_ids) &&
        s.staff_ids.length > 0 &&
        s.staff_ids.every(isValidId)
      ) {
        staffIds = [...new Set(s.staff_ids.map(Number))];
      }
    } else if (isValidId(s.staff_id)) {
      staffIds = [Number(s.staff_id)];
    }

    if (!staffIds) {
      return {
        error: `Session ${i + 1}: staff_ids must be a non-empty array of valid staff IDs.`,
      };
    }

    normalizedSessions.push({
      start_time: s.start_time,
      end_time: s.end_time,
      session_type: s.session_type,
      topic: s.topic || null,
      staff_ids: staffIds,
    });
  }

  // Check for intra-plan overlaps when two sessions share a staff member
  for (let i = 0; i < normalizedSessions.length; i++) {
    for (let j = i + 1; j < normalizedSessions.length; j++) {
      const a = normalizedSessions[i];
      const b = normalizedSessions[j];
      const timeOverlaps =
        a.start_time < b.end_time && a.end_time > b.start_time;
      if (!timeOverlaps) continue;

      const sharedStaff = a.staff_ids.some((id) => b.staff_ids.includes(id));
      if (sharedStaff) {
        return {
          error: `Sessions ${i + 1} and ${j + 1} have overlapping timings for the same staff member.`,
        };
      }
    }
  }

  const matchingDates = getMatchingDates(
    start_date,
    end_date,
    new Set(normalizedDays),
  );
  if (matchingDates.length === 0) {
    return {
      error: "No matching working days found in the selected date range.",
    };
  }

  return {
    data: {
      course_id: course_id !== undefined ? Number(course_id) : null,
      module_id: Number(module_id),
      start_date,
      end_date,
      status: status || "ACTIVE",
      working_days: normalizedDays,
      sessions: normalizedSessions,
      matchingDates,
    },
  };
};

// Save working days, session templates, and generate daily schedules + schedule_staff
const generateWeeklyPlanDetails = async (
  conn,
  weeklyScheduleId,
  creatorId,
  plan,
) => {
  const dayValues = plan.working_days.map((d) => [weeklyScheduleId, d]);
  await conn.query(
    "INSERT INTO weekly_schedule_working_days (weekly_schedule_id, working_day) VALUES ?",
    [dayValues],
  );

  let generatedCount = 0;

  for (const session of plan.sessions) {
    const [sessResult] = await conn.execute(
      `
        INSERT INTO weekly_schedule_sessions (
          weekly_schedule_id,
          start_time,
          end_time,
          session_type,
          topic
        )
        VALUES (?, ?, ?, ?, ?)
      `,
      [
        weeklyScheduleId,
        session.start_time,
        session.end_time,
        session.session_type,
        session.topic,
      ],
    );

    const weeklySessionId = sessResult.insertId;

    const templateStaffValues = session.staff_ids.map((sid) => [
      weeklySessionId,
      sid,
    ]);
    await conn.query(
      "INSERT INTO weekly_session_staff (weekly_session_id, staff_id) VALUES ?",
      [templateStaffValues],
    );

    const staffPlaceholders = session.staff_ids.map(() => "?").join(", ");
    const primaryStaffId = session.staff_ids[0];

    for (const scheduleDate of plan.matchingDates) {
      // Check overlaps for every assigned staff member on this date
      const [overlaps] = await conn.query(
        `
          SELECT DISTINCT s.schedule_id
          FROM schedules s
          LEFT JOIN schedule_staff ss
            ON s.schedule_id = ss.schedule_id
          WHERE (ss.staff_id IN (${staffPlaceholders}) OR s.staff_id IN (${staffPlaceholders}))
            AND s.schedule_date = ?
            AND s.status <> 'CANCELLED'
            AND ? < s.end_time
            AND ? > s.start_time
          LIMIT 1
        `,
        [
          ...session.staff_ids,
          ...session.staff_ids,
          scheduleDate,
          session.start_time,
          session.end_time,
        ],
      );

      if (overlaps.length > 0) {
        const conflictErr = new Error(
          `One or more assigned staff members already have an overlapping schedule on ${scheduleDate} (${session.start_time} - ${session.end_time}).`,
        );
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const [schedResult] = await conn.execute(
        `
          INSERT INTO schedules (
            module_id,
            weekly_schedule_id,
            weekly_session_id,
            staff_id,
            created_by,
            schedule_date,
            start_time,
            end_time,
            session_type,
            topic
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          plan.module_id,
          weeklyScheduleId,
          weeklySessionId,
          primaryStaffId,
          creatorId,
          scheduleDate,
          session.start_time,
          session.end_time,
          session.session_type,
          session.topic,
        ],
      );

      const scheduleId = schedResult.insertId;
      const dailyStaffValues = session.staff_ids.map((sid) => [
        scheduleId,
        sid,
      ]);
      await conn.query(
        "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES ?",
        [dailyStaffValues],
      );

      generatedCount++;
    }
  }

  return generatedCount;
};

// Validate module/course relationship, course date bounds, and active STAFF users
const validatePlanReferences = async (conn, plan) => {
  const [modRows] = await conn.execute(
    `
      SELECT m.module_id, m.course_id, c.start_date, c.end_date
      FROM modules m
      INNER JOIN courses c
        ON m.course_id = c.course_id
      WHERE m.module_id = ?
    `,
    [plan.module_id],
  );

  if (modRows.length === 0) {
    const err = new Error("Module not found.");
    err.statusCode = 404;
    throw err;
  }

  const mod = modRows[0];
  if (plan.course_id !== null && plan.course_id !== mod.course_id) {
    const err = new Error("Module does not belong to the specified course.");
    err.statusCode = 400;
    throw err;
  }

  const courseStart = toDateString(mod.start_date);
  const courseEnd = toDateString(mod.end_date);
  if (plan.start_date < courseStart || plan.end_date > courseEnd) {
    const err = new Error(
      `Weekly schedule dates must fall within the course dates (${courseStart} to ${courseEnd}).`,
    );
    err.statusCode = 400;
    throw err;
  }

  const allStaffIds = [...new Set(plan.sessions.flatMap((s) => s.staff_ids))];
  const placeholders = allStaffIds.map(() => "?").join(", ");
  const [staffRows] = await conn.query(
    `SELECT user_id FROM users WHERE user_id IN (${placeholders}) AND role = 'STAFF' AND status = 'ACTIVE'`,
    allStaffIds,
  );

  if (staffRows.length !== allStaffIds.length) {
    const err = new Error("All assigned users must be ACTIVE STAFF members.");
    err.statusCode = 400;
    throw err;
  }
};

// Attach working_days and sessions (with assigned_staff) to weekly schedule rows
const attachWeeklyDetails = async (weeklySchedules) => {
  if (weeklySchedules.length === 0) {
    return weeklySchedules;
  }

  const weeklyIds = weeklySchedules.map((w) => w.weekly_schedule_id);
  const placeholders = weeklyIds.map(() => "?").join(", ");

  const [dayRows] = await db.query(
    `SELECT weekly_schedule_id, working_day FROM weekly_schedule_working_days WHERE weekly_schedule_id IN (${placeholders})`,
    weeklyIds,
  );

  const [sessionRows] = await db.query(
    `
      SELECT
        wss.weekly_session_id,
        wss.weekly_schedule_id,
        wss.start_time,
        wss.end_time,
        wss.session_type,
        wss.topic
      FROM weekly_schedule_sessions wss
      WHERE wss.weekly_schedule_id IN (${placeholders})
      ORDER BY wss.start_time ASC, wss.weekly_session_id ASC
    `,
    weeklyIds,
  );

  const sessionIds = sessionRows.map((s) => s.weekly_session_id);
  let staffRows = [];
  if (sessionIds.length > 0) {
    const sessPlaceholders = sessionIds.map(() => "?").join(", ");
    const [rows] = await db.query(
      `
        SELECT
          wsf.weekly_session_id,
          u.user_id AS staff_id,
          u.full_name,
          u.email,
          u.designation
        FROM weekly_session_staff wsf
        INNER JOIN users u
          ON wsf.staff_id = u.user_id
        WHERE wsf.weekly_session_id IN (${sessPlaceholders})
        ORDER BY u.full_name ASC
      `,
      sessionIds,
    );
    staffRows = rows;
  }

  const daysByWeekly = new Map();
  for (const row of dayRows) {
    if (!daysByWeekly.has(row.weekly_schedule_id)) {
      daysByWeekly.set(row.weekly_schedule_id, []);
    }
    daysByWeekly.get(row.weekly_schedule_id).push(row.working_day);
  }

  const staffBySession = new Map();
  for (const row of staffRows) {
    if (!staffBySession.has(row.weekly_session_id)) {
      staffBySession.set(row.weekly_session_id, []);
    }
    staffBySession.get(row.weekly_session_id).push({
      staff_id: row.staff_id,
      full_name: row.full_name,
      email: row.email,
      designation: row.designation,
    });
  }

  const sessionsByWeekly = new Map();
  for (const row of sessionRows) {
    if (!sessionsByWeekly.has(row.weekly_schedule_id)) {
      sessionsByWeekly.set(row.weekly_schedule_id, []);
    }
    sessionsByWeekly.get(row.weekly_schedule_id).push({
      ...row,
      assigned_staff: staffBySession.get(row.weekly_session_id) || [],
    });
  }

  return weeklySchedules.map((w) => ({
    ...w,
    working_days: daysByWeekly.get(w.weekly_schedule_id) || [],
    sessions: sessionsByWeekly.get(w.weekly_schedule_id) || [],
  }));
};

const handleWeeklyDbError = (err, res, fallbackMessage) => {
  if (err.statusCode) {
    return res.status(err.statusCode).json(error(err.message));
  }

  if (err.code === "ER_SIGNAL_EXCEPTION") {
    const message = err.sqlMessage || "";
    if (message.toLowerCase().includes("overlap")) {
      return res.status(409).json(error(message));
    }
    return res.status(400).json(error(message));
  }

  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json(error("Invalid module, staff, or creator ID."));
  }

  if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
    return res.status(400).json(error("Invalid weekly schedule data."));
  }

  console.error(fallbackMessage, err);
  return res.status(500).json(error(fallbackMessage));
};

const createWeeklySchedule = async (req, res) => {
  let conn;
  try {
    const validation = validateWeeklyPayload(req.body);
    if (validation.error) {
      return res.status(400).json(error(validation.error));
    }

    const plan = validation.data;
    const creatorId =
      req.body.created_by !== undefined
        ? req.body.created_by
        : req.user?.user_id;

    if (!isValidId(creatorId)) {
      return res.status(400).json(error("Valid created_by is required."));
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    await validatePlanReferences(conn, plan);

    const [result] = await conn.execute(
      `
        INSERT INTO weekly_schedules (
          module_id,
          created_by,
          start_date,
          end_date,
          status
        )
        VALUES (?, ?, ?, ?, ?)
      `,
      [plan.module_id, creatorId, plan.start_date, plan.end_date, plan.status],
    );

    const weeklyScheduleId = result.insertId;
    const generatedCount = await generateWeeklyPlanDetails(
      conn,
      weeklyScheduleId,
      creatorId,
      plan,
    );

    await conn.commit();

    return res.status(201).json(
      success({
        weekly_schedule_id: weeklyScheduleId,
        generated_schedules_count: generatedCount,
        message: "Weekly schedule created successfully.",
      }),
    );
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    return handleWeeklyDbError(
      err,
      res,
      "Internal server error while creating weekly schedule.",
    );
  } finally {
    if (conn) {
      conn.release();
    }
  }
};

const getAllWeeklySchedules = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT
        ws.weekly_schedule_id,
        ws.module_id,
        m.module_name,
        m.course_id,
        c.course_name,
        ws.created_by,
        creator.full_name AS created_by_name,
        ws.start_date,
        ws.end_date,
        ws.status,
        ws.created_at,
        ws.updated_at
      FROM weekly_schedules ws
      INNER JOIN modules m
        ON ws.module_id = m.module_id
      INNER JOIN courses c
        ON m.course_id = c.course_id
      INNER JOIN users creator
        ON ws.created_by = creator.user_id
      ORDER BY ws.start_date DESC, ws.weekly_schedule_id DESC
    `);

    const enriched = await attachWeeklyDetails(rows);
    return res.status(200).json(success(enriched));
  } catch (err) {
    console.error("Get All Weekly Schedules Error:", err);
    return res
      .status(500)
      .json(error("Internal server error while fetching weekly schedules."));
  }
};

const getWeeklyScheduleById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid weekly schedule ID."));
    }

    const [rows] = await db.execute(
      `
        SELECT
          ws.weekly_schedule_id,
          ws.module_id,
          m.module_name,
          m.course_id,
          c.course_name,
          ws.created_by,
          creator.full_name AS created_by_name,
          ws.start_date,
          ws.end_date,
          ws.status,
          ws.created_at,
          ws.updated_at
        FROM weekly_schedules ws
        INNER JOIN modules m
          ON ws.module_id = m.module_id
        INNER JOIN courses c
          ON m.course_id = c.course_id
        INNER JOIN users creator
          ON ws.created_by = creator.user_id
        WHERE ws.weekly_schedule_id = ?
      `,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json(error("Weekly schedule not found."));
    }

    const [enriched] = await attachWeeklyDetails(rows);

    const [generatedSchedules] = await db.execute(
      `
        SELECT
          schedule_id,
          weekly_session_id,
          schedule_date,
          start_time,
          end_time,
          session_type,
          topic,
          status
        FROM schedules
        WHERE weekly_schedule_id = ?
        ORDER BY schedule_date ASC, start_time ASC
      `,
      [id],
    );

    return res.status(200).json(
      success({
        ...enriched,
        generated_schedules: generatedSchedules,
      }),
    );
  } catch (err) {
    console.error("Get Weekly Schedule By ID Error:", err);
    return res
      .status(500)
      .json(error("Internal server error while fetching weekly schedule."));
  }
};

const updateWeeklySchedule = async (req, res) => {
  let conn;
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid weekly schedule ID."));
    }

    const validation = validateWeeklyPayload(req.body);
    if (validation.error) {
      return res.status(400).json(error(validation.error));
    }
    const plan = validation.data;

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [existing] = await conn.execute(
      "SELECT weekly_schedule_id, created_by FROM weekly_schedules WHERE weekly_schedule_id = ?",
      [id],
    );
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Weekly schedule not found."));
    }

    // Do not allow update if generated schedules already have teaching logs
    const [logs] = await conn.execute(
      `
        SELECT 1
        FROM schedules s
        INNER JOIN teaching_logs tl
          ON tl.schedule_id = s.schedule_id
        WHERE s.weekly_schedule_id = ?
        LIMIT 1
      `,
      [id],
    );
    if (logs.length > 0) {
      await conn.rollback();
      return res
        .status(409)
        .json(
          error(
            "Cannot update weekly schedule because generated schedules already have teaching logs.",
          ),
        );
    }

    await validatePlanReferences(conn, plan);

    const creatorId =
      req.body.created_by !== undefined
        ? req.body.created_by
        : existing[0].created_by;

    // Remove old generated schedules (cascades schedule_staff) and old templates
    await conn.execute("DELETE FROM schedules WHERE weekly_schedule_id = ?", [
      id,
    ]);
    await conn.execute(
      "DELETE FROM weekly_schedule_working_days WHERE weekly_schedule_id = ?",
      [id],
    );
    await conn.execute(
      "DELETE FROM weekly_schedule_sessions WHERE weekly_schedule_id = ?",
      [id],
    );

    await conn.execute(
      `
        UPDATE weekly_schedules
        SET
          module_id = ?,
          created_by = ?,
          start_date = ?,
          end_date = ?,
          status = ?
        WHERE weekly_schedule_id = ?
      `,
      [
        plan.module_id,
        creatorId,
        plan.start_date,
        plan.end_date,
        plan.status,
        id,
      ],
    );

    const generatedCount = await generateWeeklyPlanDetails(
      conn,
      Number(id),
      creatorId,
      plan,
    );

    await conn.commit();

    return res.status(200).json(
      success({
        weekly_schedule_id: Number(id),
        generated_schedules_count: generatedCount,
        message: "Weekly schedule updated successfully.",
      }),
    );
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    return handleWeeklyDbError(
      err,
      res,
      "Internal server error while updating weekly schedule.",
    );
  } finally {
    if (conn) {
      conn.release();
    }
  }
};

const deleteWeeklySchedule = async (req, res) => {
  let conn;
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json(error("Invalid weekly schedule ID."));
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [existing] = await conn.execute(
      "SELECT weekly_schedule_id FROM weekly_schedules WHERE weekly_schedule_id = ?",
      [id],
    );
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json(error("Weekly schedule not found."));
    }

    // Do not allow delete if generated schedules already have teaching logs
    const [logs] = await conn.execute(
      `
        SELECT 1
        FROM schedules s
        INNER JOIN teaching_logs tl
          ON tl.schedule_id = s.schedule_id
        WHERE s.weekly_schedule_id = ?
        LIMIT 1
      `,
      [id],
    );
    if (logs.length > 0) {
      await conn.rollback();
      return res
        .status(409)
        .json(
          error(
            "Cannot delete weekly schedule because generated schedules already have teaching logs.",
          ),
        );
    }

    // Delete generated daily schedules first (FK on schedules.weekly_schedule_id is RESTRICT)
    await conn.execute("DELETE FROM schedules WHERE weekly_schedule_id = ?", [
      id,
    ]);

    // Delete weekly plan (cascades working_days, sessions, weekly_session_staff)
    await conn.execute(
      "DELETE FROM weekly_schedules WHERE weekly_schedule_id = ?",
      [id],
    );

    await conn.commit();

    return res.status(200).json(
      success({
        weekly_schedule_id: Number(id),
        message: "Weekly schedule deleted successfully.",
      }),
    );
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    return handleWeeklyDbError(
      err,
      res,
      "Internal server error while deleting weekly schedule.",
    );
  } finally {
    if (conn) {
      conn.release();
    }
  }
};

module.exports = {
  createWeeklySchedule,
  getAllWeeklySchedules,
  getWeeklyScheduleById,
  updateWeeklySchedule,
  deleteWeeklySchedule,
};
