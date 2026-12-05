const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const { USER_GENDERS } = require("../constants/options");

const router = express.Router();

const PROFILE_FIELDS = ["educationLevel", "course", "fieldOfStudy", "state", "category", "gender", "annualIncome"];

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  educationLevel: u.educationLevel,
  course: u.course,
  fieldOfStudy: u.fieldOfStudy,
  state: u.state,
  category: u.category,
  gender: u.gender,
  annualIncome: u.annualIncome,
  profileCompleted: u.profileCompleted,
  role: u.role || "user",
});

const makeToken = (user) => jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const str = (v) => (typeof v === "string" ? v.trim() : "");

// SIGNUP
router.post("/signup", async (req, res) => {
  try {
    const body = req.body || {};
    const email = str(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!str(body.name) || !email || !password || PROFILE_FIELDS.some((f) => !str(body[f]))) {
      return res.status(400).json({ message: "Please provide all required fields." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }
    if (!USER_GENDERS.includes(str(body.gender))) {
      return res.status(400).json({ message: "Invalid gender value." });
    }
    if (await User.findOne({ email })) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const user = await User.create({
      name: str(body.name),
      email,
      password: await bcrypt.hash(password, 10),
      educationLevel: str(body.educationLevel),
      course: str(body.course),
      fieldOfStudy: str(body.fieldOfStudy),
      state: str(body.state),
      category: str(body.category),
      gender: str(body.gender),
      annualIncome: str(body.annualIncome),
      // role is never taken from the request
    });

    res.status(201).json({ message: "Account created successfully.", token: makeToken(user), user: publicUser(user) });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({ message: "Signup failed." });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const email = str(req.body && req.body.email).toLowerCase();
    const password = req.body && typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) return res.status(400).json({ message: "Email and password are required." });

    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    res.json({ message: "Login successful.", token: makeToken(user), user: publicUser(user) });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error while logging in." });
  }
});

// CURRENT USER
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ message: "Failed to fetch profile." });
  }
});

// UPDATE PROFILE
router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const body = req.body || {};
    if (!str(body.name) || PROFILE_FIELDS.some((f) => !str(body[f]))) {
      return res.status(400).json({ message: "Please provide all required profile fields." });
    }
    if (!USER_GENDERS.includes(str(body.gender))) {
      return res.status(400).json({ message: "Invalid gender value." });
    }

    const update = { name: str(body.name), profileCompleted: true };
    for (const f of PROFILE_FIELDS) update[f] = str(body[f]);

    const user = await User.findByIdAndUpdate(req.userId, update, { new: true, runValidators: true }).select("-password");
    if (!user) return res.status(404).json({ message: "User not found." });

    res.json({ message: "Profile updated successfully.", user: publicUser(user) });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ message: "Failed to update profile." });
  }
});

module.exports = router;
