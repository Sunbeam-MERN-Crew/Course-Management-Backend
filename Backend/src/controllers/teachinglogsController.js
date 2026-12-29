const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

// --------------------------------------------------
// COMMON VALIDATION FUNCTIONS
// --------------------------------------------------

// Check whether ID is a valid positive integer
const isValidId = (id) => {
    return (
        id !== undefined &&
        id !== null &&
        id !== "" &&
        Number.isInteger(Number(id)) &&
        Number(id) > 0
    );
};

// Check whether time is in HH:MM:SS format
const isValidTime = (time) => {
    return (
        typeof time === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)
    );
};

// Get logged-in user's information
// Requires authentication middleware to set req.user
const getCurrentUser = (req) => {
    if (!req.user) return null;

    return {
        user_id: req.user.user_id ?? req.user.id,
        role: req.user.role
    };
};


// --------------------------------------------------
// 1. ADD TEACHING LOG
// POST /api/logs/add
// --------------------------------------------------

const addTeachingLog = async (req, res) => {
    try {
        const user = getCurrentUser(req);

        if (!user || !isValidId(user.user_id)) {
            return res.status(401).json(error("Please login first."));
        }

        if (user.role !== "STAFF") {
            return res.status(403).json(error("Only staff can add teaching logs."));
        }

        const {
            schedule_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            remarks,
            status
        } = req.body;

        // Validate required fields
        if (
            !isValidId(schedule_id) ||
            typeof topics_covered !== "string" ||
            !topics_covered.trim()
        ) {
            return res.status(400).json(
                error("Schedule ID and topics covered are required.")
            );
        }

        // Validate status
        const logStatus = status || "DRAFT";

        if (!["DRAFT", "SUBMITTED"].includes(logStatus)) {
            return res.status(400).json(error("Invalid teaching log status."));
        }

        // Validate actual teaching times
        if (
            (actual_start_time == null) !==
            (actual_end_time == null)
        ) {
            return res.status(400).json(
                error("Both actual start time and end time must be provided together.")
            );
        }

        if (
            actual_start_time != null &&
            (
                !isValidTime(actual_start_time) ||
                !isValidTime(actual_end_time) ||
                actual_end_time <= actual_start_time
            )
        ) {
            return res.status(400).json(
                error("Invalid teaching time. End time must be later than start time.")
            );
        }

        // Submitted logs require actual teaching times
        if (
            logStatus === "SUBMITTED" &&
            (!actual_start_time || !actual_end_time)
        ) {
            return res.status(400).json(
                error("Actual start and end times are required to submit a log.")
            );
        }

        // Check whether schedule belongs to logged-in staff
        const [schedules] = await db.execute(
            `SELECT schedule_id
             FROM schedules
             WHERE schedule_id = ?
             AND staff_id = ?
             AND status <> 'CANCELLED'`,
            [schedule_id, user.user_id]
        );

        if (schedules.length === 0) {
            return res.status(404).json(
                error("Schedule not found or it does not belong to you.")
            );
        }

        // Insert teaching log
        const sql = `
            INSERT INTO teaching_logs (
                schedule_id,
                topics_covered,
                actual_start_time,
                actual_end_time,
                remarks,
                status,
                submitted_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await db.execute(sql, [
            schedule_id,
            topics_covered.trim(),
            actual_start_time || null,
            actual_end_time || null,
            remarks || null,
            logStatus,
            logStatus === "SUBMITTED" ? new Date() : null
        ]);

        return res.status(201).json(
            success({
                log_id: result.insertId,
                message: "Teaching log created successfully."
            })
        );

    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(
                error("A teaching log already exists for this schedule.")
            );
        }

        if (err.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json(error("Invalid schedule ID."));
        }

        console.error("Add Teaching Log Error:", err);

        return res.status(500).json(
            error("Internal server error while creating teaching log.")
        );
    }
};


// --------------------------------------------------
// 2. GET MY TEACHING LOGS
// GET /api/logs/my
// --------------------------------------------------

const getMyLogs = async (req, res) => {
    try {
        const user = getCurrentUser(req);

        if (!user || !isValidId(user.user_id)) {
            return res.status(401).json(error("Please login first."));
        }

        const sql = `
            SELECT
                tl.log_id,
                tl.schedule_id,
                tl.topics_covered,
                tl.actual_start_time,
                tl.actual_end_time,
                tl.hours_completed,
                tl.remarks,
                tl.status,
                tl.submitted_at,
                tl.reviewed_by,
                tl.rejection_reason,
                s.schedule_date,
                s.start_time,
                s.end_time,
                s.session_type,
                s.topic AS scheduled_topic
            FROM teaching_logs tl
            INNER JOIN schedules s
                ON tl.schedule_id = s.schedule_id
            WHERE s.staff_id = ?
            ORDER BY tl.created_at DESC
        `;

        const [logs] = await db.execute(sql, [user.user_id]);

        return res.status(200).json(success(logs));

    } catch (err) {
        console.error("Get My Logs Error:", err);

        return res.status(500).json(
            error("Internal server error while fetching your logs.")
        );
    }
};


// --------------------------------------------------
// 3. GET ALL STAFF TEACHING LOGS
// GET /api/logs/all
// --------------------------------------------------

const getAllLogs = async (req, res) => {
    try {
        const user = getCurrentUser(req);

        if (!user) {
            return res.status(401).json(error("Please login first."));
        }

        if (user.role !== "ADMIN") {
            return res.status(403).json(
                error("Only admin can view all teaching logs.")
            );
        }

        const sql = `
            SELECT
                tl.log_id,
                tl.schedule_id,
                tl.topics_covered,
                tl.actual_start_time,
                tl.actual_end_time,
                tl.hours_completed,
                tl.remarks,
                tl.status,
                tl.submitted_at,
                tl.reviewed_by,
                tl.rejection_reason,
                s.schedule_date,
                s.start_time,
                s.end_time,
                s.session_type,
                s.topic AS scheduled_topic,
                u.user_id AS staff_id,
                u.full_name AS staff_name
            FROM teaching_logs tl
            INNER JOIN schedules s
                ON tl.schedule_id = s.schedule_id
            INNER JOIN users u
                ON s.staff_id = u.user_id
            ORDER BY tl.created_at DESC
        `;

        const [logs] = await db.execute(sql);

        return res.status(200).json(success(logs));

    } catch (err) {
        console.error("Get All Logs Error:", err);

        return res.status(500).json(
            error("Internal server error while fetching all logs.")
        );
    }
};


// --------------------------------------------------
// 4. GET TEACHING LOG BY ID
// GET /api/logs/:logId
// --------------------------------------------------

const getLogById = async (req, res) => {
    try {
        const user = getCurrentUser(req);
        const { logId } = req.params;

        if (!user) {
            return res.status(401).json(error("Please login first."));
        }

        if (!isValidId(logId)) {
            return res.status(400).json(error("Invalid teaching log ID."));
        }

        const sql = `
            SELECT
                tl.*,
                s.staff_id,
                s.schedule_date,
                s.start_time,
                s.end_time,
                s.session_type,
                s.topic AS scheduled_topic,
                u.full_name AS staff_name
            FROM teaching_logs tl
            INNER JOIN schedules s
                ON tl.schedule_id = s.schedule_id
            INNER JOIN users u
                ON s.staff_id = u.user_id
            WHERE tl.log_id = ?
        `;

        const [logs] = await db.execute(sql, [logId]);

        if (logs.length === 0) {
            return res.status(404).json(error("Teaching log not found."));
        }

        // Staff can only view their own log
        if (
            user.role !== "ADMIN" &&
            Number(logs[0].staff_id) !== Number(user.user_id)
        ) {
            return res.status(403).json(error("You cannot access this log."));
        }

        return res.status(200).json(success(logs[0]));

    } catch (err) {
        console.error("Get Log By ID Error:", err);

        return res.status(500).json(
            error("Internal server error while fetching teaching log.")
        );
    }
};


// --------------------------------------------------
// 5. UPDATE OWN TEACHING LOG
// PUT /api/logs/:logId
// --------------------------------------------------

const updateTeachingLog = async (req, res) => {
    try {
        const user = getCurrentUser(req);
        const { logId } = req.params;

        if (!user) {
            return res.status(401).json(error("Please login first."));
        }

        if (user.role !== "STAFF") {
            return res.status(403).json(
                error("Only staff can update their teaching logs.")
            );
        }

        if (!isValidId(logId)) {
            return res.status(400).json(error("Invalid teaching log ID."));
        }

        const {
            topics_covered,
            actual_start_time,
            actual_end_time,
            remarks,
            status
        } = req.body;

        // Find the log and check ownership
        const [logs] = await db.execute(
            `SELECT tl.log_id, tl.status
             FROM teaching_logs tl
             INNER JOIN schedules s
                ON tl.schedule_id = s.schedule_id
             WHERE tl.log_id = ?
             AND s.staff_id = ?`,
            [logId, user.user_id]
        );

        if (logs.length === 0) {
            return res.status(404).json(error("Teaching log not found."));
        }

        if (!["DRAFT", "SUBMITTED"].includes(logs[0].status)) {
            return res.status(400).json(
                error("Approved or rejected logs cannot be updated.")
            );
        }

        // Validate fields
        if (
            typeof topics_covered !== "string" ||
            !topics_covered.trim()
        ) {
            return res.status(400).json(
                error("Topics covered are required.")
            );
        }

        const logStatus = status || logs[0].status;

        if (!["DRAFT", "SUBMITTED"].includes(logStatus)) {
            return res.status(400).json(error("Invalid teaching log status."));
        }

        if (
            (actual_start_time == null) !==
            (actual_end_time == null)
        ) {
            return res.status(400).json(
                error("Both actual start and end times must be provided together.")
            );
        }

        if (
            actual_start_time != null &&
            (
                !isValidTime(actual_start_time) ||
                !isValidTime(actual_end_time) ||
                actual_end_time <= actual_start_time
            )
        ) {
            return res.status(400).json(error("Invalid teaching time."));
        }

        if (
            logStatus === "SUBMITTED" &&
            (!actual_start_time || !actual_end_time)
        ) {
            return res.status(400).json(
                error("Actual teaching times are required for submission.")
            );
        }

        const sql = `
            UPDATE teaching_logs
            SET
                topics_covered = ?,
                actual_start_time = ?,
                actual_end_time = ?,
                remarks = ?,
                status = ?,
                submitted_at = CASE
                    WHEN ? = 'SUBMITTED'
                    THEN COALESCE(submitted_at, CURRENT_TIMESTAMP)
                    ELSE NULL
                END
            WHERE log_id = ?
        `;

        await db.execute(sql, [
            topics_covered.trim(),
            actual_start_time || null,
            actual_end_time || null,
            remarks || null,
            logStatus,
            logStatus,
            logId
        ]);

        return res.status(200).json(
            success({
                log_id: Number(logId),
                message: "Teaching log updated successfully."
            })
        );

    } catch (err) {
        console.error("Update Teaching Log Error:", err);

        return res.status(500).json(
            error("Internal server error while updating teaching log.")
        );
    }
};


// --------------------------------------------------
// 6. DELETE OWN TEACHING LOG
// DELETE /api/logs/:logId
// --------------------------------------------------

const deleteTeachingLog = async (req, res) => {
    try {
        const user = getCurrentUser(req);
        const { logId } = req.params;

        if (!user) {
            return res.status(401).json(error("Please login first."));
        }

        if (user.role !== "STAFF") {
            return res.status(403).json(
                error("Only staff can delete their teaching logs.")
            );
        }

        if (!isValidId(logId)) {
            return res.status(400).json(error("Invalid teaching log ID."));
        }

        // Check ownership and status
        const [logs] = await db.execute(
            `SELECT tl.log_id, tl.status
             FROM teaching_logs tl
             INNER JOIN schedules s
                ON tl.schedule_id = s.schedule_id
             WHERE tl.log_id = ?
             AND s.staff_id = ?`,
            [logId, user.user_id]
        );

        if (logs.length === 0) {
            return res.status(404).json(error("Teaching log not found."));
        }

        if (logs[0].status !== "DRAFT") {
            return res.status(400).json(
                error("Only draft teaching logs can be deleted.")
            );
        }

        await db.execute(
            "DELETE FROM teaching_logs WHERE log_id = ?",
            [logId]
        );

        return res.status(200).json(
            success({
                message: "Teaching log deleted successfully."
            })
        );

    } catch (err) {
        console.error("Delete Teaching Log Error:", err);

        return res.status(500).json(
            error("Internal server error while deleting teaching log.")
        );
    }
};


// --------------------------------------------------
// 7. ADMIN REVIEW TEACHING LOG
// PUT /api/logs/:logId/review
// --------------------------------------------------

const reviewTeachingLog = async (req, res) => {
    try {
        const user = getCurrentUser(req);
        const { logId } = req.params;
        const { status, rejection_reason } = req.body;

        if (!user) {
            return res.status(401).json(error("Please login first."));
        }

        if (user.role !== "ADMIN") {
            return res.status(403).json(
                error("Only admin can review teaching logs.")
            );
        }

        if (!isValidId(logId)) {
            return res.status(400).json(error("Invalid teaching log ID."));
        }

        if (!["APPROVED", "REJECTED"].includes(status)) {
            return res.status(400).json(
                error("Status must be APPROVED or REJECTED.")
            );
        }

        if (
            status === "REJECTED" &&
            (
                typeof rejection_reason !== "string" ||
                !rejection_reason.trim()
            )
        ) {
            return res.status(400).json(
                error("Rejection reason is required.")
            );
        }

        // Check whether log exists and is submitted
        const [logs] = await db.execute(
            `SELECT log_id, status
             FROM teaching_logs
             WHERE log_id = ?`,
            [logId]
        );

        if (logs.length === 0) {
            return res.status(404).json(error("Teaching log not found."));
        }

        if (logs[0].status !== "SUBMITTED") {
            return res.status(400).json(
                error("Only submitted teaching logs can be reviewed.")
            );
        }

        const sql = `
            UPDATE teaching_logs
            SET
                status = ?,
                reviewed_by = ?,
                reviewed_at = CURRENT_TIMESTAMP,
                rejection_reason = ?
            WHERE log_id = ?
        `;

        await db.execute(sql, [
            status,
            user.user_id,
            status === "REJECTED" ? rejection_reason.trim() : null,
            logId
        ]);

        return res.status(200).json(
            success({
                log_id: Number(logId),
                status: status,
                message: `Teaching log ${status.toLowerCase()} successfully.`
            })
        );

    } catch (err) {
        console.error("Review Teaching Log Error:", err);

        return res.status(500).json(
            error("Internal server error while reviewing teaching log.")
        );
    }
};


// --------------------------------------------------
// EXPORT ALL FUNCTIONS
// --------------------------------------------------

module.exports = {
    addTeachingLog,
    getMyLogs,
    getAllLogs,
    getLogById,
    updateTeachingLog,
    deleteTeachingLog,
    reviewTeachingLog
};
