const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
    addTeachingLog,
    getMyLogs,
    getAllLogs,
    getLogById,
    updateTeachingLog,
    deleteTeachingLog,
    reviewTeachingLog
} = require("../controllers/teachinglogsController");

// Protect every route
router.use(authenticate);

router.post("/add", authorize("STAFF"), addTeachingLog);

router.get("/my", authorize("STAFF"), getMyLogs);

router.get("/all", authorize("ADMIN"), getAllLogs);

router.get("/:logId", authorize("ADMIN", "STAFF"), getLogById);

router.put("/:logId", authorize("STAFF"), updateTeachingLog);

router.delete("/:logId", authorize("STAFF"), deleteTeachingLog);

router.put("/:logId/review", authorize("ADMIN"), reviewTeachingLog);

module.exports = router;