const express = require("express");
const mongoose = require("mongoose");
const Scholarship = require("../models/Scholarship");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const { matchScholarships } = require("../utils/matcher");

const router = express.Router();

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/scholarships  -> all visible scholarships (public, same as before)
router.get("/", async (req, res) => {
  try {
    const items = await Scholarship.find({ isActive: true }).select("-__v").lean();
    res.json(items);
  } catch (error) {
    console.error("Get scholarships error:", error);
    res.status(500).json({ message: "Failed to fetch scholarships." });
  }
});

// GET /api/scholarships/filter?educationLevel=&fieldOfStudy=&providerType=&location=
router.get("/filter", async (req, res) => {
  try {
    const { educationLevel, fieldOfStudy, providerType, location } = req.query;
    const filter = { isActive: true };

    if (educationLevel) filter.educationLevels = String(educationLevel);
    if (fieldOfStudy) filter.fieldsOfStudy = { $regex: escapeRegex(fieldOfStudy), $options: "i" };
    if (providerType) filter.providerType = String(providerType).toLowerCase();
    if (location) filter.location = { $regex: escapeRegex(location), $options: "i" };

    const scholarships = await Scholarship.find(filter).select("-__v").lean();
    res.json({ count: scholarships.length, scholarships });
  } catch (error) {
    console.error("Scholarship filter error:", error);
    res.status(500).json({ message: "Failed to filter scholarships." });
  }
});

// GET /api/scholarships/recommended  (needs login)
router.get("/recommended", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password").lean();
    if (!user) return res.status(404).json({ message: "User not found." });

    const scholarships = await Scholarship.find({ isActive: true }).select("-__v").lean();
    const results = matchScholarships(user, scholarships);

    console.log(`[recommended] active: ${scholarships.length} | matched: ${results.length}`);
    res.json(results);
  } catch (error) {
    console.error("Scholarship recommendation error:", error);
    res.status(500).json({ message: "Failed to generate scholarship recommendations." });
  }
});

// GET /api/scholarships/:id  (keep LAST so it does not swallow /filter or /recommended)
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid scholarship id." });
    }
    const scholarship = await Scholarship.findOne({ _id: req.params.id, isActive: true }).select("-__v").lean();
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found." });
    res.json(scholarship);
  } catch (error) {
    console.error("Get scholarship by ID error:", error);
    res.status(500).json({ message: "Failed to fetch scholarship." });
  }
});

module.exports = router;