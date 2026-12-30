
const db = require("../config/db");
const bcrypt = require("bcrypt");
const { success, error } = require("../utils/apiResponses");

// Validate positive integer ID
const isValidId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
};

// 1. Add Staff
const addStaff = async (req, res) => {
    try {
        const { full_name, email, password, designation } = req.body;

        if (!full_name || !email || !password) {
            return res.status(400).json(
                error("Full name, email and password are required")
            );
        }

        if (typeof full_name !== "string" || !full_name.trim()) {
            return res.status(400).json(error("Invalid full name"));
        }

        if (typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json(error("Invalid email address"));
        }

        if (typeof password !== "string" || password.length < 6) {
            return res.status(400).json(
                error("Password must contain at least 6 characters")
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO users
            (full_name, email, password_hash, role, designation)
            VALUES (?, ?, ?, 'STAFF', ?)
        `;

        const [result] = await db.execute(sql, [
            full_name.trim(),
            email.trim().toLowerCase(),
            hashedPassword,
            designation || null
        ]);

        return res.status(201).json(
            success({
                message: "Staff added successfully",
                staff_id: result.insertId
            })
        );

    } catch (err) {
        console.error("Add Staff Error:", err);

        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(error("Email already exists"));
        }

        return res.status(500).json(error("Error adding staff"));
    }
};


// 2. Get All Staff
const getAllStaff = async (req, res) => {
    try {
        const sql = `
            SELECT
                user_id,
                full_name,
                email,
                role,
                status,
                designation,
                created_at,
                updated_at
            FROM users
            WHERE role = 'STAFF'
            ORDER BY created_at DESC
        `;

        const [rows] = await db.execute(sql);

        return res.status(200).json(success(rows));

    } catch (err) {
        console.error("Get All Staff Error:", err);
        return res.status(500).json(error("Error fetching staff"));
    }
};


// 3. Get Staff By ID
const getStaffById = async (req, res) => {
    try {
        const { staffId } = req.params;

        if (!isValidId(staffId)) {
            return res.status(400).json(error("Invalid staff ID"));
        }

        const sql = `
            SELECT
                user_id,
                full_name,
                email,
                role,
                status,
                designation,
                created_at,
                updated_at
            FROM users
            WHERE user_id = ? AND role = 'STAFF'
        `;

        const [rows] = await db.execute(sql, [staffId]);

        if (rows.length === 0) {
            return res.status(404).json(error("Staff not found"));
        }

        return res.status(200).json(success(rows[0]));

    } catch (err) {
        console.error("Get Staff By ID Error:", err);
        return res.status(500).json(error("Error fetching staff"));
    }
};


// 4. Update Staff
const updateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;
        const { full_name, email, password, designation } = req.body;

        if (!isValidId(staffId)) {
            return res.status(400).json(error("Invalid staff ID"));
        }

        if (!full_name || !email) {
            return res.status(400).json(
                error("Full name and email are required")
            );
        }

        if (typeof full_name !== "string" || !full_name.trim()) {
            return res.status(400).json(error("Invalid full name"));
        }

        if (typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json(error("Invalid email address"));
        }

        if (password !== undefined &&
            (typeof password !== "string" || password.length < 6)) {
            return res.status(400).json(
                error("Password must contain at least 6 characters")
            );
        }

        let sql;
        let values;

        if (password) {
            const hashedPassword = await bcrypt.hash(password, 10);

            sql = `
                UPDATE users
                SET full_name = ?,
                    email = ?,
                    password_hash = ?,
                    designation = ?
                WHERE user_id = ? AND role = 'STAFF'
            `;

            values = [
                full_name.trim(),
                email.trim().toLowerCase(),
                hashedPassword,
                designation || null,
                staffId
            ];
        } else {
            sql = `
                UPDATE users
                SET full_name = ?,
                    email = ?,
                    designation = ?
                WHERE user_id = ? AND role = 'STAFF'
            `;

            values = [
                full_name.trim(),
                email.trim().toLowerCase(),
                designation || null,
                staffId
            ];
        }

        const [result] = await db.execute(sql, values);

        if (result.affectedRows === 0) {
            return res.status(404).json(error("Staff not found"));
        }

        return res.status(200).json(
            success({ message: "Staff updated successfully" })
        );

    } catch (err) {
        console.error("Update Staff Error:", err);

        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(error("Email already exists"));
        }

        return res.status(500).json(error("Error updating staff"));
    }
};


// 5. Deactivate Staff
const deactivateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;

        if (!isValidId(staffId)) {
            return res.status(400).json(error("Invalid staff ID"));
        }

        const sql = `
            UPDATE users
            SET status = 'INACTIVE'
            WHERE user_id = ?
              AND role = 'STAFF'
              AND status = 'ACTIVE'
        `;

        const [result] = await db.execute(sql, [staffId]);

        if (result.affectedRows === 0) {
            return res.status(404).json(
                error("Staff not found or already inactive")
            );
        }

        return res.status(200).json(
            success({ message: "Staff deactivated successfully" })
        );

    } catch (err) {
        console.error("Deactivate Staff Error:", err);
        return res.status(500).json(error("Error deactivating staff"));
    }
};


// 6. Activate Staff
const activateStaff = async (req, res) => {
    try {
        const { staffId } = req.params;

        if (!isValidId(staffId)) {
            return res.status(400).json(error("Invalid staff ID"));
        }

        const sql = `
            UPDATE users
            SET status = 'ACTIVE'
            WHERE user_id = ?
              AND role = 'STAFF'
              AND status = 'INACTIVE'
        `;

        const [result] = await db.execute(sql, [staffId]);

        if (result.affectedRows === 0) {
            return res.status(404).json(
                error("Staff not found or already active")
            );
        }

        return res.status(200).json(
            success({ message: "Staff activated successfully" })
        );

    } catch (err) {
        console.error("Activate Staff Error:", err);
        return res.status(500).json(error("Error activating staff"));
    }
};


module.exports = {
    addStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
    deactivateStaff,
    activateStaff
};
