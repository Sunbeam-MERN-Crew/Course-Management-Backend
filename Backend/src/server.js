const express = require("express");
const dotenv = require("dotenv");
const courseRoutes = require("./routes/courseRoutes");
const moduleRoutes = require("./routes/moduleRoutes");
const authRoutes = require("./routes/authRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes")
const teachinglogsRoutes = require("./routes/teachinglogsRoutes");
const userRoutes = require("./routes/userRoutes");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

const userRoutes = require("./routes/userRoutes");

app.use("/api/users", userRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/modules", moduleRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/schedules",scheduleRoutes);
app.use("/api/logs", teachinglogsRoutes);

app.listen(PORT, () => {
  console.log(`Server is running on port: ${PORT}`);
});
