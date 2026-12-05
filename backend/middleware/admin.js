// Must run AFTER middleware/auth.js. The role is read from the database
// every time, so removing admin rights takes effect immediately.
const User = require("../models/User");

module.exports = async function requireAdmin(req, res, next) {
  try {
    const user = await User.findById(req.userId).select("role").lean();
    if (!user || user.role !== "admin") {
      return res.status(403).json({ message: "Admin access required." });
    }
    next();
  } catch (error) {
    console.error("Admin check error:", error);
    res.status(500).json({ message: "Could not verify admin access." });
  }
};
