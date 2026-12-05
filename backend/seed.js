// Safe seeding from data/scholarships.js
//   node seed.js --dry-run   validate and preview (no database needed)
//   node seed.js             add only scholarships that are missing (keeps IDs and admin edits)
//   node seed.js --update    also overwrite existing ones with the file's version
//   node seed.js --prune     also HIDE database scholarships that are not in the file
require("dotenv").config();
const mongoose = require("mongoose");
const Scholarship = require("./models/Scholarship");
const raw = require("./data/scholarships");
const { sanitizeScholarship } = require("./utils/sanitize");

const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const UPDATE = args.includes("--update");
const PRUNE = args.includes("--prune");

function prepare() {
  const good = [];
  const problems = [];
  const seen = new Set();

  raw.forEach((item, i) => {
    const { data, errors } = sanitizeScholarship(item);
    const label = data.name || `record #${i + 1}`;
    if (errors.length) return problems.push(`${label}: ${errors.join(" ")}`);
    if (seen.has(data.name)) return problems.push(`${label}: duplicate name in the file (skipped).`);
    seen.add(data.name);
    good.push(data);
  });
  return { good, problems };
}

async function run() {
  const { good, problems } = prepare();
  console.log(`File has ${raw.length} records: ${good.length} valid, ${problems.length} with problems.`);
  problems.forEach((p) => console.log("  ✗", p));

  if (DRY) {
    good.forEach((s) => console.log(`  ✓ ${s.name}  [${s.educationLevels.join("/")}] categories: ${s.categories.join(",") || "-"}`));
    console.log("Dry run only. Nothing was written.");
    return;
  }

  await mongoose.connect(process.env.MONGO_URI);
  let added = 0, updated = 0, skipped = 0, hidden = 0;

  for (const s of good) {
    const existing = await Scholarship.findOne({ name: s.name }).select("_id").lean();
    if (!existing) {
      await Scholarship.create(s);
      added++;
    } else if (UPDATE) {
      await Scholarship.updateOne({ _id: existing._id }, { $set: s }, { runValidators: true });
      updated++;
    } else skipped++;
  }

  if (PRUNE) {
    const res = await Scholarship.updateMany(
      { name: { $nin: good.map((s) => s.name) }, isActive: true },
      { $set: { isActive: false } }
    );
    hidden = res.modifiedCount || 0;
  }

  console.log(`Added ${added}, updated ${updated}, left unchanged ${skipped}, hidden ${hidden}.`);
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
