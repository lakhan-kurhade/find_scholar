// Usage:
//   node createAdmin.js you@example.com "AStrongPassword"   -> creates, or promotes + resets password
//   node createAdmin.js existing@user.com                    -> promotes an existing user
//   node createAdmin.js you@example.com --demote             -> removes admin rights
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function run() {
  const args = process.argv.slice(2);
  const demote = args.includes("--demote");
  const [emailArg, passwordArg] = args.filter((a) => !a.startsWith("--"));

  if (!emailArg) {
    console.log('Usage: node createAdmin.js email@example.com ["password"] [--demote]');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is missing in .env");
    process.exit(1);
  }
  if (passwordArg && passwordArg.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  const email = emailArg.toLowerCase().trim();
  await mongoose.connect(process.env.MONGO_URI);

  const user = await User.findOne({ email }).select("_id").lean();

  if (demote) {
    if (!user) console.log("No such user.");
    else {
      await User.updateOne({ _id: user._id }, { $set: { role: "user" } });
      console.log(`${email} is no longer an admin.`);
    }
  } else if (user) {
    // updateOne skips full-document validation, so old accounts with missing profile fields still work
    const set = { role: "admin" };
    if (passwordArg) set.password = await bcrypt.hash(passwordArg, 10);
    await User.updateOne({ _id: user._id }, { $set: set });
    console.log(`${email} is now an admin${passwordArg ? " (password reset)" : ""}.`);
  } else {
    if (!passwordArg) {
      console.error("User does not exist. Give a password to create it.");
      await mongoose.disconnect();
      process.exit(1);
    }
    await User.create({
      name: "Admin",
      email,
      password: await bcrypt.hash(passwordArg, 10),
      educationLevel: "UG",
      course: "Admin",
      fieldOfStudy: "Admin",
      state: "Maharashtra",
      category: "Open",
      gender: "Prefer not to say",
      annualIncome: "Below ₹1 Lakh",
      role: "admin",
    });
    console.log(`Admin account created for ${email}.`);
  }

  await mongoose.disconnect();
}

run().catch((e) => {
  console.error("createAdmin failed:", e.message);
  process.exit(1);
});