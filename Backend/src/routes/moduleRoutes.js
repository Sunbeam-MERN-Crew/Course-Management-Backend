
const express = require("express");
const { authenticate } = require('../middlewares/authMiddleware');

const router = express.Router();

const {
    createModule,
    getAllModules,
    getModuleById,
    getModulesByCourseId,
    updateModule,
    patchModule,
    deleteModule
} = require("../controllers/moduleController");

router.use(authenticate);

// Create a module
router.post("/", createModule);

// Get all modules
router.get("/", getAllModules);

// Get modules belonging to a particular course
router.get("/course/:courseId", getModulesByCourseId);

// Get a particular module
router.get("/:id", getModuleById);

// Update complete module
router.put("/:id", updateModule);

// Update selected module fields
router.patch("/:id", patchModule);

// Delete module
router.delete("/:id", deleteModule);

module.exports = router;
