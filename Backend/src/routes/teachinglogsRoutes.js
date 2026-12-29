const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");

const {
    addTeachingLog,
    getMyLogs,
    getAllLogs,
    getLogById,
    updateTeachingLog,
    deleteTeachingLog,
    reviewTeachingLog
} = require("../controllers/teachinglogsController");

// Protect every route below this line
router.use(authenticate);

router.post("/add" ,  addTeachingLog);
router.get("/my", getMyLogs);
router.get("/all", getAllLogs);
router.get("/:logId", getLogById);
router.put("/:logId", updateTeachingLog);
router.delete("/:logId", deleteTeachingLog);
router.put("/:logId/review", reviewTeachingLog);

module.exports = router;