const express = require("express");
const router = express.Router();

const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");

const {
  createModule,
  getAllModules,
  getModuleById,
  getModulesByCourseId,
  updateModule,
  patchModule,
  deleteModule,
} = require("../controllers/moduleController");

router.use(authenticate);

// Create module — ADMIN only
router.post("/", authorize("ADMIN"), createModule);

// View modules — ADMIN and STAFF
router.get("/", authorize("ADMIN", "STAFF"), getAllModules);
router.get(
  "/course/:courseId",
  authorize("ADMIN", "STAFF"),
  getModulesByCourseId,
);
router.get("/:id", authorize("ADMIN", "STAFF"), getModuleById);

// Update module — ADMIN only
router.put("/:id", authorize("ADMIN"), updateModule);
router.patch("/:id", authorize("ADMIN"), patchModule);

// Delete module — ADMIN only
router.delete("/:id", authorize("ADMIN"), deleteModule);

module.exports = router;
