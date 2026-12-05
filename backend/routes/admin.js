// Admin-only API. Every route needs a valid login AND role === "admin" (checked in the database).
const express = require("express");
const mongoose = require("mongoose");
const Scholarship = require("../models/Scholarship");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const requireAdmin = require("../middleware/admin");
const { sanitizeScholarship } = require("../utils/sanitize");

const router = express.Router();

router.use(authMiddleware, requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const checkId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid scholarship id." });
  }
  next();
};

const handleWriteError = (error, res, action) => {
  if (error.code === 11000) {
    return res.status(409).json({ message: "A scholarship with this name already exists." });
  }
  if (error.name === "ValidationError") {
    const first = Object.values(error.errors || {})[0];
    return res.status(400).json({ message: first?.message || "Scholarship data is not valid." });
  }
  console.error(`Admin ${action} error:`, error);
  return res.status(500).json({ message: `Failed to ${action} scholarship.` });
};

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  try {
    const [total, active, users] = await Promise.all([
      Scholarship.countDocuments(),
      Scholarship.countDocuments({ isActive: true }),
      User.countDocuments(),
    ]);
    res.json({ total, active, inactive: total - active, users });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({ message: "Failed to load stats." });
  }
});

// GET /api/admin/scholarships?search=&status=all|active|inactive&page=1&limit=20
router.get("/scholarships", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const search = String(req.query.search || "").trim().slice(0, 100);
    const status = String(req.query.status || "all");

    const filter = {};
    if (status === "active") filter.isActive = true;
    if (status === "inactive") filter.isActive = false;
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: rx }, { provider: rx }];
    }

    const [items, total] = await Promise.all([
      Scholarship.find(filter).select("-__v").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Scholarship.countDocuments(filter),
    ]);

    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    console.error("Admin list error:", error);
    res.status(500).json({ message: "Failed to load scholarships." });
  }
});

// GET /api/admin/scholarships/:id  (works for inactive ones too)
router.get("/scholarships/:id", checkId, async (req, res) => {
  try {
    const scholarship = await Scholarship.findById(req.params.id).select("-__v").lean();
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found." });
    res.json(scholarship);
  } catch (error) {
    console.error("Admin get error:", error);
    res.status(500).json({ message: "Failed to load scholarship." });
  }
});

// POST /api/admin/scholarships
router.post("/scholarships", async (req, res) => {
  try {
    const { data, errors } = sanitizeScholarship({ markVerified: true, ...req.body });
    if (errors.length) return res.status(400).json({ message: errors[0], errors });

    const created = await Scholarship.create(data);
    res.status(201).json({ message: "Scholarship added.", scholarship: created });
  } catch (error) {
    handleWriteError(error, res, "add");
  }
});

// PUT /api/admin/scholarships/:id   (full update from the edit form)
router.put("/scholarships/:id", checkId, async (req, res) => {
  try {
    const { data, errors } = sanitizeScholarship(req.body);
    if (errors.length) return res.status(400).json({ message: errors[0], errors });

    const updated = await Scholarship.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: "Scholarship not found." });
    res.json({ message: "Scholarship updated.", scholarship: updated });
  } catch (error) {
    handleWriteError(error, res, "update");
  }
});

// PATCH /api/admin/scholarships/:id/active   { isActive: true|false }  (hide/show without deleting)
router.patch("/scholarships/:id/active", checkId, async (req, res) => {
  try {
    if (typeof req.body.isActive !== "boolean") {
      return res.status(400).json({ message: "isActive must be true or false." });
    }

    const updated = await Scholarship.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: req.body.isActive } },
      { new: true }
    );

    if (!updated) return res.status(404).json({ message: "Scholarship not found." });
    res.json({ message: req.body.isActive ? "Scholarship is now visible." : "Scholarship hidden.", scholarship: updated });
  } catch (error) {
    handleWriteError(error, res, "update");
  }
});

// DELETE /api/admin/scholarships/:id  (permanent)
router.delete("/scholarships/:id", checkId, async (req, res) => {
  try {
    const deleted = await Scholarship.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Scholarship not found." });
    res.json({ message: "Scholarship deleted.", id: req.params.id });
  } catch (error) {
    handleWriteError(error, res, "delete");
  }
});

module.exports = router;
