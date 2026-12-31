const db = require("../config/db");
const bcrypt = require("bcrypt"); 
const { success, error } = require("../utils/apiResponses");

const createUser = async (req, res) => {
  try {
    const { full_name, email, password, role, designation } = req.body;

    if (!full_name || !email || !password || !role) {
      return res
        .status(400)
        .json(error("Full name, email, password and role are required"));
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const sql = `INSERT INTO users
            (full_name, email, password_hash, role, designation)
            VALUES (?, ?, ?, ?, ?)`;

    const [result] = await db.execute(sql, [
      full_name,
      email,
      hashedPassword,
      role,
      designation || null,
    ]);

    return res.status(201).json(success({ user_id: result.insertId })); // changes by diksha due to error
  } catch (error) {
    console.error("Create User Error:", error);

    res.status(500).json({
        status: "error",
        message: "Error creating user"
    });
    return res.status(201).json(success({ user_id: result.insertId }));
  } catch (err) {
    console.error("Create User Error:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json(error("Email already exists"));
    }

    return res.status(500).json(error("Error creating user"));
  }
}

const getAllUsers = async (req, res) => {
  try {
    const sql = `SELECT
                user_id,
                full_name,
                email,
                role,
                status,
                designation,
                created_at,
                updated_at
            FROM users
            WHERE status = 'ACTIVE'`;

    const [rows] = await db.execute(sql);
    return res.status(200).json(success(rows));
  } catch (err) {
    // console.error("Get All Users Error:", err);
    // Log error details for debugging

    return res.status(500).json(error("Error fetching users"));
  }
};

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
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
            WHERE user_id = ? AND status = 'ACTIVE'
        `;

    const [rows] = await db.execute(sql, [id]);

    if (rows.length === 0) return res.status(404).json(error("User not found"));

    return res.status(200).json(success(rows[0]));
  } catch (err) {
    // console.error("Get User By ID Error:", err);
    // Log error details for debugging

    return res.status(500).json(error("Error fetching the user"));
  }
};


const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { full_name, email, password, role, designation } = req.body;

        // Validate required fields
        if (!full_name || !email || !password || !role) {
            return res.status(400).json(
                error("Full name, email, password and role are required")
            );
        }

        // Generate bcrypt hash
        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            UPDATE users
            SET
                full_name = ?,
                email = ?,
                password_hash = ?,
                role = ?,
                designation = ?
            WHERE user_id = ? AND status = 'ACTIVE'
        `;

        const [result] = await db.execute(sql, [
            full_name,
            email,
            hashedPassword,
            role,
            designation || null,
            id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json(
                error("User not found or no changes made")
            );
        }

        return res.status(200).json(
            success({
                message: "User updated successfully"
            })
        );

    } catch (err) {
        console.error("Update User Error:", err);

        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(
                error("Email already exists")
            );
        }

        return res.status(500).json(
            error("Error updating user")
        );
    }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `
            UPDATE users
            SET status = 'INACTIVE'
            WHERE user_id = ? AND status = 'ACTIVE'
    `;

    const [result] = await db.execute(sql, [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json(error("User not found or already inactive"));
    }

    return res
      .status(200)
      .json(success({ message: "User deactivated successfully" }));
  } catch (err) {
    // console.error("Delete User Error:", err);
    // Log error details for debugging

    return res.status(500).json(error("Error deactivating or deleting"));
  }
};

module.exports = {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
};
