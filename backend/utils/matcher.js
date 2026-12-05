// Pure matching logic (no database access) so it can be unit tested.
//
// Step 1 – hard rules REMOVE a scholarship: gender, education level, category,
//          income (band definitely above the limit), field of study, location.
// Step 2 – whatever is left is scored 0-100 so the best matches come first.

const { lower, normalizeEducation, normalizeCategory, normalizeGender } = require("../constants/options");

const LAKH = 100000;
const list = (v) => (Array.isArray(v) ? v : []);

// ---------- income ----------
// "Below ₹1 Lakh" -> 0..1L   "₹1 - ₹2.5 Lakh" -> 1L..2.5L   "Above ₹10 Lakh" -> 10L..∞
// Works for old dash/case variants too ("₹1–2.5 lakh").
function incomeBand(text) {
  const t = lower(text).replace(/,/g, "");
  const nums = (t.match(/\d+(\.\d+)?/g) || []).map(Number);
  if (nums.length === 0) return null;
  if (/below|under|less/.test(t)) return { min: 0, max: nums[0] * LAKH };
  if (/above|over|more/.test(t)) return { min: nums[0] * LAKH, max: Infinity };
  if (nums.length >= 2) return { min: nums[0] * LAKH, max: nums[1] * LAKH };
  return { min: nums[0] * LAKH, max: nums[0] * LAKH };
}

// "no"    -> the whole band is above the limit
// "maybe" -> the limit sits inside the band (student must verify)
// "ok"    -> the whole band is within the limit (or the scheme has no limit)
function checkIncome(s, user) {
  const limit = s.maxIncome;
  const band = incomeBand(user.annualIncome);
  if (limit == null || !band) return "ok";
  if (band.min >= limit) return "no";
  if (band.max > limit) return "maybe";
  return "ok";
}

// ---------- gender ----------
function userGenderKey(user) {
  const g = normalizeGender(user.gender);
  return g ? g.toLowerCase() : "other";
}

function checkGender(s, user) {
  const keys = list(s.genders).map(lower).filter((g) => g === "male" || g === "female");
  if (keys.length === 0 || keys.length === 2) return { ok: true, restricted: false };
  return { ok: keys.includes(userGenderKey(user)), restricted: true };
}

// ---------- education ----------
function checkEducation(s, user) {
  const levels = list(s.educationLevels).map(normalizeEducation).filter(Boolean);
  if (levels.length === 0) return { ok: true, explicit: false };
  const mine = normalizeEducation(user.educationLevel);
  return { ok: !!mine && levels.includes(mine), explicit: true };
}

// ---------- category ----------
function checkCategory(s, user) {
  const cats = list(s.categories).map(lower).filter(Boolean);
  const mine = lower(normalizeCategory(user.category) || user.category);

  // No category rule, or open to everyone
  if (cats.length === 0 || cats.includes("open") || cats.includes("all")) {
    // Still reward a direct hit (e.g. the list names the student's category too)
    return { ok: true, explicit: cats.includes(mine) && mine !== "open", note: null };
  }
  if (cats.includes(mine)) return { ok: true, explicit: true, note: null };

  // "minority" is a community rule the app does not collect: keep the scheme but ask the student to check.
  if (cats.includes("minority")) return { ok: true, explicit: false, note: "Open to eligible minority communities. Please verify." };

  return { ok: false, explicit: true, note: null };
}

// ---------- field of study ----------
const FAMILIES = [
  ["engineering", "computer science", "information technology"],
  ["medical", "medicine", "pharmacy"],
];

const relatedFields = (a, b) => FAMILIES.some((f) => f.includes(a) && f.includes(b));

function checkField(s, user) {
  const fields = list(s.fieldsOfStudy).map(lower).filter(Boolean);
  if (fields.length === 0) return { ok: true, exact: false };
  if (fields.some((f) => f.includes("all eligible") || f.includes("higher education"))) {
    return { ok: true, exact: false };
  }
  const uf = lower(user.fieldOfStudy);
  const uc = lower(user.course);
  const exact = fields.some((f) => uf && (f === uf || uf.includes(f) || f.includes(uf)));
  if (exact) return { ok: true, exact: true };
  const related = fields.some((f) => uf && relatedFields(f, uf));
  const viaCourse = fields.some((f) => uc && f.length > 3 && uc.includes(f));
  return { ok: related || viaCourse, exact: false };
}

// ---------- location ----------
const GENERIC_LOCATIONS = ["india", "all india", "all"];

function checkLocation(s, user) {
  const locs = list(s.location).map(lower).filter(Boolean);
  if (locs.length === 0) return { ok: true, specific: false };
  if (locs.includes("international")) return { ok: true, specific: false };

  // ["Maharashtra", "India"] means a Maharashtra scheme: the state decides, "India" is just the country.
  const places = locs.filter((l) => !GENERIC_LOCATIONS.includes(l));
  if (places.length === 0) return { ok: true, specific: false };
  return places.includes(lower(user.state)) ? { ok: true, specific: true } : { ok: false, specific: false };
}

// ---------- main ----------
function matchScholarships(user, scholarships) {
  const results = [];

  for (const s of scholarships) {
    const gender = checkGender(s, user);
    const education = checkEducation(s, user);
    const category = checkCategory(s, user);
    const income = checkIncome(s, user);
    const field = checkField(s, user);
    const location = checkLocation(s, user);

    if (!gender.ok || !education.ok || !category.ok || !field.ok || !location.ok) continue;
    if (income === "no") continue;

    let score = 40; // passed every hard rule
    const matched = [];
    const warnings = [];

    if (education.explicit) { score += 15; matched.push("Education level matches"); }
    else { score += 8; matched.push("Open to all education levels"); }

    if (field.exact) { score += 15; matched.push("Field of study matches"); }
    else { score += 8; matched.push("Open to your field of study"); }

    if (location.specific) { score += 10; matched.push("Available in your state"); }
    else { score += 5; matched.push("Available across India"); }

    if (category.explicit) { score += 10; matched.push("Category matches"); }
    else { score += 4; }
    if (category.note) { warnings.push(category.note); score -= 6; }

    if (gender.restricted) { score += 5; matched.push("Gender requirement matches"); }

    if (income === "ok") {
      score += s.maxIncome != null ? 5 : 3;
      if (s.maxIncome != null) matched.push("Income is within the limit");
    } else {
      warnings.push("Your income range may be above the limit. Please verify.");
    }

    score = Math.max(0, Math.min(100, score));

    results.push({
      ...s,
      matchScore: score,
      matchPercentage: score,
      eligibilityStatus: warnings.length ? "Check eligibility" : "Eligible",
      matchedCriteria: matched,
      failedCriteria: warnings,
    });
  }

  results.sort((a, b) => b.matchScore - a.matchScore || String(a.name).localeCompare(String(b.name)));
  return results;
}

module.exports = {
  matchScholarships,
  incomeBand,
  checkIncome,
  checkGender,
  checkEducation,
  checkCategory,
  checkField,
  checkLocation,
};
