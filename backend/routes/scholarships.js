const express = require("express");
const Scholarship = require("../models/Scholarship");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const { matchScholarships } = require("../utils/matcher");

const router = express.Router();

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

module.exports = router;
