const express = require('express');
const router = express.Router();
const { authenticate } = require("../middlewares/authMiddleware");

const { createUser,getAllUsers,getUserById,updateUser,deleteUser } = require("../controllers/userControllers");

router.use(authenticate);

router.post("/",createUser);

router.get("/",getAllUsers);

router.get("/:id",getUserById);

router.put("/:id",updateUser);

router.delete("/:id",deleteUser);   

module.exports = router;
