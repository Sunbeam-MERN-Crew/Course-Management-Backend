const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const courseRoutes = require("./routes/courseRoutes");
const moduleRoutes = require("./routes/moduleRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const teachinglogsRoutes = require("./routes/teachinglogsRoutes");
const adminDashRoutes = require("./routes/adminDashRoutes");
const staffDashRoutes = require("./routes/staffDashRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

app.use("/api/users", userRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/modules", moduleRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/logs", teachinglogsRoutes);
app.use("/api/dashboard/admin", adminDashRoutes);
app.use("/api/dashboard/staff", staffDashRoutes);

app.listen(PORT, () => {
    console.log(`Server is running on port: ${PORT}`);
});