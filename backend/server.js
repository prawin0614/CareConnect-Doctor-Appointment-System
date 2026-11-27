require("dotenv").config();

const express = require("express");
const RateLimitBucket = require("./models/RateLimitBucket");
const connectDB = require("./config/db");
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const protectedRoutes = require("./routes/protectedRoutes");
const roleTestRoutes = require("./routes/roleTestRoutes");
const userRoutes = require("./routes/userRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const clinicRoutes = require("./routes/clinicRoutes");
const adminDoctorRoutes = require("./routes/adminDoctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const specialtyRoutes = require("./routes/specialtyRoutes");
const adminSpecialtyRoutes = require("./routes/adminSpecialtyRoutes");
const adminClinicRoutes = require("./routes/adminClinicRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const adminReviewRoutes = require("./routes/adminReviewRoutes");
const adminDashboardRoutes = require("./routes/adminDashboardRoutes");
const adminPatientRoutes = require("./routes/adminPatientRoutes");
const adminScheduleRoutes = require("./routes/adminScheduleRoutes");
const {
  startReminderWorker,
  stopReminderWorker,
} = require("./services/reminderWorker");

const app = express();
const PORT = process.env.PORT || 5000;

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 120;

async function requestRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const windowStart = Math.floor(now / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS;
  const bucketId = `${key}:${windowStart}`;

  try {
    const bucket = await RateLimitBucket.findOneAndUpdate(
      { _id: bucketId },
      {
        $inc: { count: 1 },
        $setOnInsert: {
          expiresAt: new Date(windowStart + RATE_LIMIT_WINDOW_MS * 2),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    if (bucket.count > RATE_LIMIT_MAX_REQUESTS) {
      return res.status(429).json({
        message: "Too many requests. Please try again later.",
      });
    }
    return next();
  } catch (error) {
    console.error(
      "Rate limiter unavailable:",
      error.code || error.message || "RATE_LIMIT_STORE_UNAVAILABLE",
    );
    return res.status(503).json({
      message: "Request protection is temporarily unavailable.",
    });
  }
}

function corsHeaders(req, res, next) {
  const configuredOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const requestOrigin = req.get("Origin");
  const allowAllOrigins = configuredOrigins.includes("*");
  const originAllowed =
    Boolean(requestOrigin) &&
    (allowAllOrigins || configuredOrigins.includes(requestOrigin));
  if (requestOrigin && originAllowed) {
    res.setHeader(
      "Access-Control-Allow-Origin",
      allowAllOrigins ? "*" : requestOrigin,
    );
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  }
  if (req.method === "OPTIONS") {
    return requestOrigin && originAllowed
      ? res.status(204).send()
      : res.status(403).json({ message: "Origin is not allowed." });
  }
  return next();
}

app.use(express.json({ limit: "100kb" }));
app.use(corsHeaders);
app.use(requestRateLimit);

app.get("/", (req, res) => {
  res.json({
    message: "CareConnect API is running",
  });
});

app.use("/api/v1", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", protectedRoutes);
app.use("/api/v1/test", roleTestRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/clinics", clinicRoutes);
app.use("/api/v1/admin/doctors", adminDoctorRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/specialties", specialtyRoutes);
app.use("/api/v1/admin/specialties", adminSpecialtyRoutes);
app.use("/api/v1/admin/clinics", adminClinicRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/admin/reviews", adminReviewRoutes);
app.use("/api/v1/admin/dashboard", adminDashboardRoutes);
app.use("/api/v1/admin/patients", adminPatientRoutes);
app.use("/api/v1/admin/schedules", adminScheduleRoutes);

app.use((req, res) => {
  return res.status(404).json({ message: "Route not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large." });
  }
  return res.status(500).json({ message: "Internal server error." });
});

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`CareConnect API running on port ${PORT}`);
      startReminderWorker();
    });
  } catch (error) {
    console.error("Failed to start CareConnect:", error.message);
    process.exit(1);
  }
}

function shutdown(signal) {
  stopReminderWorker();
  process.exit(signal ? 0 : 1);
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

startServer();