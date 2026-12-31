// ADMIN DASHBOARD API CONTROLLER


const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

// Get Admin Dashboard Summary
const getAdminDashboard = async (req, res) => {
    try {
        const sql = `
            SELECT

            -- Active staff
            (SELECT COUNT(*)
             FROM users
             WHERE role = 'STAFF'
             AND status = 'ACTIVE') AS active_staff,

            -- Total courses
            (SELECT COUNT(*)
             FROM courses) AS total_courses,

            -- Ongoing courses
            (SELECT COUNT(*)
             FROM courses
             WHERE status = 'ONGOING') AS ongoing_courses,

            -- Upcoming courses
            (SELECT COUNT(*)
             FROM courses
             WHERE status = 'PLANNED') AS upcoming_courses,

            -- Total schedules
            (SELECT COUNT(*)
             FROM schedules) AS total_schedules,

            -- Completed schedules
            (SELECT COUNT(*)
             FROM schedules
             WHERE status = 'COMPLETED') AS completed_schedules,

            -- Total teaching logs
            (SELECT COUNT(*)
             FROM teaching_logs) AS total_logs,

            -- Draft logs
            (SELECT COUNT(*)
             FROM teaching_logs
             WHERE status = 'DRAFT') AS draft_logs,

            -- Submitted logs
            (SELECT COUNT(*)
             FROM teaching_logs
             WHERE status = 'SUBMITTED') AS submitted_logs,

            -- Approved logs
            (SELECT COUNT(*)
             FROM teaching_logs
             WHERE status = 'APPROVED') AS approved_logs,

            -- Rejected logs
            (SELECT COUNT(*)
             FROM teaching_logs
             WHERE status = 'REJECTED') AS rejected_logs,

            -- Total approved teaching hours
            (SELECT COALESCE(SUM(hours_completed), 0)
             FROM teaching_logs
             WHERE status = 'APPROVED') AS total_approved_hours
        `;

        const [rows] = await db.execute(sql);

        return res.status(200).json(
            success({
                dashboard: rows[0]
            })
        );

    } catch (err) {
        console.error("Admin Dashboard Error:", err);

        return res.status(500).json(
            error("Error fetching admin dashboard")
        );
    }
};

module.exports = {getAdminDashboard};
