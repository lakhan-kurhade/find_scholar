require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const scholarshipRoutes = require("./routes/scholarships");
const adminRoutes = require("./routes/admin");

// Fail fast with a clear message instead of crashing later on the first request.
for (const key of ["MONGO_URI", "JWT_SECRET"]) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();

app.set("trust proxy", 1); // Render sits behind a proxy; needed for correct client IPs (rate limiting)
app.disable("x-powered-by");

// The mobile app does not need CORS. Set CORS_ORIGIN (comma separated) only if you use a web build.
const origins = (process.env.CORS_ORIGIN || "").split(",").map((o) => o.trim()).filter(Boolean);
app.use(cors(origins.length ? { origin: origins } : { origin: false }));

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => res.json({ status: "Find Scholar API running" }));
app.get("/health", (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));

app.use("/api/auth", authRoutes);
app.use("/api/scholarships", scholarshipRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found." }));

// Bad JSON bodies and anything unexpected
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON body." });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "Request body too large." });
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Something went wrong." });
});

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });