
const express = require("express");
const router = express.Router();

const {
    addTeachingLog,
    getMyLogs,
    getAllLogs,
    getLogById,
    updateTeachingLog,
    deleteTeachingLog,
    reviewTeachingLog
} = require("../controllers/teachinglogsController");

// 1. Submit teaching log
router.post("/add", addTeachingLog);

// 2. Get own teaching logs
router.get("/my", getMyLogs);

// 3. Get all staff logs
router.get("/all", getAllLogs);

// 4. Get particular teaching log
router.get("/:logId", getLogById);

// 5. Update own teaching log
router.put("/:logId", updateTeachingLog);

// 6. Delete own teaching log
router.delete("/:logId", deleteTeachingLog);

// 7. Admin reviews teaching log
router.put("/:logId/review", reviewTeachingLog);

module.exports = router;
