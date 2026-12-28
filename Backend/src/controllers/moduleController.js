
const db = require("../config/db");
const { success, error } = require("../utils/apiResponses");

const MODULE_STATUSES = [
    "PLANNED",
    "ONGOING",
    "COMPLETED",
    "INACTIVE"
];

// Validate positive integer IDs
const isValidId = (id) => {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
};

// Validate module data
const validateModule = (data) => {
    if (!isValidId(data.course_id)) {
        return "Valid course_id is required";
    }

    if (
        typeof data.module_order !== "number" ||
        !Number.isInteger(data.module_order) ||
        data.module_order <= 0
    ) {
        return "module_order must be a positive integer";
    }

    if (
        typeof data.module_name !== "string" ||
        !data.module_name.trim()
    ) {
        return "module_name is required";
    }

    if (
        typeof data.planned_hours !== "number" ||
        !Number.isFinite(data.planned_hours) ||
        data.planned_hours <= 0
    ) {
        return "planned_hours must be a positive number";
    }

    if (!MODULE_STATUSES.includes(data.status)) {
        return "Invalid module status";
    }

    if (
        data.description !== null &&
        data.description !== undefined &&
        typeof data.description !== "string"
    ) {
        return "description must be a string or null";
    }

    return null;
};

// Check whether parent course exists
const courseExists = async (courseId) => {
    const [rows] = await db.execute(
        "SELECT course_id FROM courses WHERE course_id = ?",
        [courseId]
    );

    return rows.length > 0;
};

// CREATE MODULE
const createModule = async (req, res) => {
    try {
        const {
            course_id,
            module_order,
            module_name,
            description = null,
            planned_hours,
            status = "PLANNED"
        } = req.body || {};

        const moduleData = {
            course_id,
            module_order,
            module_name,
            description,
            planned_hours,
            status
        };

        const validationError = validateModule(moduleData);

        if (validationError) {
            return res.status(400).json(error(validationError));
        }

        const exists = await courseExists(course_id);

        if (!exists) {
            return res.status(404).json(
                error("Course not found")
            );
        }

        const [result] = await db.execute(
            `INSERT INTO modules
            (course_id, module_order, module_name, description,
             planned_hours, status)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                course_id,
                module_order,
                module_name.trim(),
                description,
                planned_hours,
                status
            ]
        );

        return res.status(201).json(
            success({
                message: "Module created successfully",
                module_id: result.insertId
            })
        );

    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(
                error("This module order already exists for this course")
            );
        }

        console.error("Create Module Error:", err);
        return res.status(500).json(error("Failed to create module"));
    }
};

// GET ALL MODULES
const getAllModules = async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT * FROM modules
             ORDER BY course_id ASC, module_order ASC`
        );

        return res.status(200).json(success(rows));

    } catch (err) {
        console.error("Get All Modules Error:", err);
        return res.status(500).json(error("Failed to fetch modules"));
    }
};

// GET MODULE BY ID
const getModuleById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json(error("Invalid module ID"));
        }

        const [rows] = await db.execute(
            "SELECT * FROM modules WHERE module_id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json(error("Module not found"));
        }

        return res.status(200).json(success(rows[0]));

    } catch (err) {
        console.error("Get Module Error:", err);
        return res.status(500).json(error("Failed to fetch module"));
    }
};

// GET MODULES BY COURSE ID
const getModulesByCourseId = async (req, res) => {
    try {
        const { courseId } = req.params;

        if (!isValidId(courseId)) {
            return res.status(400).json(error("Invalid course ID"));
        }

        const exists = await courseExists(courseId);

        if (!exists) {
            return res.status(404).json(error("Course not found"));
        }

        const [rows] = await db.execute(
            `SELECT * FROM modules
             WHERE course_id = ?
             ORDER BY module_order ASC`,
            [courseId]
        );

        return res.status(200).json(success(rows));

    } catch (err) {
        console.error("Get Modules By Course Error:", err);
        return res.status(500).json(error("Failed to fetch course modules"));
    }
};

// UPDATE COMPLETE MODULE (PUT)
const updateModule = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json(error("Invalid module ID"));
        }

        const {
            course_id,
            module_order,
            module_name,
            description,
            planned_hours,
            status
        } = req.body || {};

        const moduleData = {
            course_id,
            module_order,
            module_name,
            description,
            planned_hours,
            status
        };

        const validationError = validateModule(moduleData);

        if (validationError) {
            return res.status(400).json(error(validationError));
        }

        const exists = await courseExists(course_id);

        if (!exists) {
            return res.status(404).json(error("Course not found"));
        }

        const [result] = await db.execute(
            `UPDATE modules
             SET course_id = ?,
                 module_order = ?,
                 module_name = ?,
                 description = ?,
                 planned_hours = ?,
                 status = ?
             WHERE module_id = ?`,
            [
                course_id,
                module_order,
                module_name.trim(),
                description,
                planned_hours,
                status,
                id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json(error("Module not found"));
        }

        return res.status(200).json(
            success({ message: "Module updated successfully" })
        );

    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(
                error("This module order already exists for this course")
            );
        }

        console.error("Update Module Error:", err);
        return res.status(500).json(error("Failed to update module"));
    }
};

// PARTIAL UPDATE (PATCH)
const patchModule = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json(error("Invalid module ID"));
        }

        const allowedFields = [
            "course_id",
            "module_order",
            "module_name",
            "description",
            "planned_hours",
            "status"
        ];

        const body = req.body;

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body) ||
            Object.keys(body).length === 0
        ) {
            return res.status(400).json(
                error("Provide at least one field to update")
            );
        }

        const invalidFields = Object.keys(body).filter(
            key => !allowedFields.includes(key)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json(
                error(`Invalid fields: ${invalidFields.join(", ")}`)
            );
        }

        const [rows] = await db.execute(
            "SELECT * FROM modules WHERE module_id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json(error("Module not found"));
        }

        const current = rows[0];

        // Merge existing values with requested changes
        const updatedData = {
            course_id: current.course_id,
            module_order: current.module_order,
            module_name: current.module_name,
            description: current.description,
            planned_hours: Number(current.planned_hours),
            status: current.status,
            ...body
        };

        // Convert numeric fields if Postman sends them as numbers
        // (JSON numeric values are already numbers)

        const validationError = validateModule(updatedData);

        if (validationError) {
            return res.status(400).json(error(validationError));
        }

        const exists = await courseExists(updatedData.course_id);

        if (!exists) {
            return res.status(404).json(error("Course not found"));
        }

        await db.execute(
            `UPDATE modules
             SET course_id = ?,
                 module_order = ?,
                 module_name = ?,
                 description = ?,
                 planned_hours = ?,
                 status = ?
             WHERE module_id = ?`,
            [
                updatedData.course_id,
                updatedData.module_order,
                updatedData.module_name.trim(),
                updatedData.description,
                updatedData.planned_hours,
                updatedData.status,
                id
            ]
        );

        return res.status(200).json(
            success({ message: "Module partially updated successfully" })
        );

    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json(
                error("This module order already exists for this course")
            );
        }

        console.error("Patch Module Error:", err);
        return res.status(500).json(error("Failed to update module"));
    }
};

// DELETE MODULE
const deleteModule = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json(error("Invalid module ID"));
        }

        const [result] = await db.execute(
            "DELETE FROM modules WHERE module_id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json(error("Module not found"));
        }

        return res.status(200).json(
            success({ message: "Module deleted successfully" })
        );

    } catch (err) {
        if (
            err.code === "ER_ROW_IS_REFERENCED_2" ||
            err.code === "ER_ROW_IS_REFERENCED"
        ) {
            return res.status(409).json(
                error("Cannot delete module because dependent records exist")
            );
        }

        console.error("Delete Module Error:", err);
        return res.status(500).json(error("Failed to delete module"));
    }
};

module.exports = {
    createModule,
    getAllModules,
    getModuleById,
    getModulesByCourseId,
    updateModule,
    patchModule,
    deleteModule
};
