
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { error } = require("../utils/apiResponses");

const authenticate = async (req, res, next) => {
    // 1. Extract token
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
        return res.status(401).json(error("Token not found"));
    }

    let decoded;

    // 2. Verify JWT
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        return res.status(401).json(error("Invalid or expired token"));
    }

    // 3. Check whether user exists and is active
    try {
        const [rows] = await db.query(
            "SELECT user_id, role, status FROM users WHERE user_id = ?",
            [decoded.user_id]
        );

        if (rows.length === 0) {
            return res.status(401).json(error("User account not found"));
        }

        const user = rows[0];

        if (user.status !== "ACTIVE") {
            return res.status(403).json(error("Your account is inactive"));
        }

        // 4. Attach current user information to request
        req.user = {
            user_id: user.user_id,
            email: decoded.email,
            role: user.role
        };

        next();

    } catch (err) {
        console.error("Authentication Middleware Error:", err);
        return res.status(500).json(error("Internal server error"));
    }
};

module.exports = { authenticate };
