const express = require('express');
const router = express.Router();
const { authenticate } = require("../middlewares/authMiddleware");
const authorize = require("../middlewares/authorize");


const { createUser,getAllUsers,getUserById,updateUser,deleteUser } = require("../controllers/userControllers");

router.use(authenticate);
router.use(authorize("ADMIN"));

router.post("/",createUser);

router.get("/",getAllUsers);

router.get("/:id",getUserById);

router.put("/:id",updateUser);

router.delete("/:id",deleteUser);   

module.exports = router;
