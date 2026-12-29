const jwt = require('jsonwebtoken');
require('dotenv').config();

const { success, error } = require('../utils/apiResponses');

const authenticate = (req, res, next) => {

    const token = req.headers.authorization?.split(" ")[1];

    // If no token is found
    if (!token) {
        return res.status(401).json(error("Token not found"));
    }

    // Verify the token
    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);

        console.log("New request:", req.url, "by user:", req.user);

        next();

    } catch (err) {
        return res.status(401).json(error("Invalid or expired token"));
    }
};

module.exports = { authenticate };