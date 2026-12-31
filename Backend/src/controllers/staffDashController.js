// STAFF DASHBOARD API CONTROLLER


const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

// Get Staff Dashboard Summary
const getStaffDashboard = async (req, res) => {
    try {
        const staffId = req.query.staff_id;

        // Validate staff ID
        if (
            !staffId ||
            !/^[1-9]\d*$/.test(String(staffId))
        ) {
            return res.status(400).json(
                error("Valid staff ID is required")
            );
        }

        // Check whether staff exists
        const [staff] = await db.execute(
            `SELECT user_id
             FROM users
             WHERE user_id = ?
             AND role = 'STAFF'`,
            [staffId]
        );

        if (staff.length === 0) {
            return res.status(404).json(
                error("Staff member not found")
            );
        }

        const sql = `
            SELECT

            -- Total schedules assigned to staff
            (SELECT COUNT(*)
             FROM schedules
             WHERE staff_id = ?) AS total_schedules,

            -- Upcoming schedules
            (SELECT COUNT(*)
             FROM schedules
             WHERE staff_id = ?
             AND status = 'SCHEDULED'
             AND schedule_date >= CURDATE()) AS upcoming_schedules,

            -- Completed schedules
            (SELECT COUNT(*)
             FROM schedules
             WHERE staff_id = ?
             AND status = 'COMPLETED') AS completed_schedules,

            -- Missed schedules
            (SELECT COUNT(*)
             FROM schedules
             WHERE staff_id = ?
             AND status = 'SCHEDULED'
             AND schedule_date < CURDATE()) AS missed_schedules,

            -- Total teaching logs
            (SELECT COUNT(*)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?) AS total_logs,

            -- Draft logs
            (SELECT COUNT(*)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?
             AND tl.status = 'DRAFT') AS draft_logs,

            -- Submitted logs
            (SELECT COUNT(*)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?
             AND tl.status = 'SUBMITTED') AS submitted_logs,

            -- Approved logs
            (SELECT COUNT(*)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?
             AND tl.status = 'APPROVED') AS approved_logs,

            -- Rejected logs
            (SELECT COUNT(*)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?
             AND tl.status = 'REJECTED') AS rejected_logs,

            -- Total approved teaching hours
            (SELECT COALESCE(SUM(tl.hours_completed), 0)
             FROM teaching_logs tl
             INNER JOIN schedules s
             ON tl.schedule_id = s.schedule_id
             WHERE s.staff_id = ?
             AND tl.status = 'APPROVED') AS approved_hours
        `;

        const [rows] = await db.execute(sql, [
            staffId,
            staffId,
            staffId,
            staffId,
            staffId,
            staffId,
            staffId,
            staffId,
            staffId,
            staffId
        ]);

        return res.status(200).json(
            success({
                dashboard: rows[0]
            })
        );

    } catch (err) {
        console.error("Staff Dashboard Error:", err);

        return res.status(500).json(
            error("Error fetching staff dashboard")
        );
    }
};

module.exports = {
    getStaffDashboard
};
