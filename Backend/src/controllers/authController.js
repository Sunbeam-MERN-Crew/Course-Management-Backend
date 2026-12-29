const db = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const { success, error } = require("../utils/apiResponses");

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check required fields
        if (!email || !password) {
            return res.status(400).json(error("Email and password are required"));
        }

        // Find user using email
        const sql = `
            SELECT
                user_id,
                full_name,
                email,
                password_hash,
                role,
                status,
                designation
            FROM users
            WHERE email = ?
        `;

        const [rows] = await db.execute(sql, [email]);

        // Check whether user exists
        if (rows.length === 0) {
            return res.status(401).json(error("Invalid email or password"));
        }

        const user = rows[0];

        // Check whether user is active
        if (user.status !== "ACTIVE") {
            return res.status(403).json(error("Your account is inactive"));
        }

        // Compare entered password with stored password hash
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordValid) {
            return res.status(401).json(error("Invalid email or password"));
        }

        // Generate JWT token
        const payload = {
            user_id: user.user_id,
            email: user.email,
            role: user.role
        };

        const token = jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Return user details and token
        return res.status(200).json(success({
            message: "Login successful",
            token: token,
            user: {
                user_id: user.user_id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                designation: user.designation
            }
        }));

    } catch (err) {
        console.error("Login Error:", err);
        return res.status(500).json(error("Error during login"));
    }
};

module.exports = { login };