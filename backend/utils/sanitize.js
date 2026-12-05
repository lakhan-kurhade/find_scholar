// Cleans scholarship data coming from the admin form or the seed file.
// Returns { data, errors }. Unknown fields are dropped.

const {
  lower,
  PROVIDER_TYPES,
  SCHOLARSHIP_GENDERS,
  normalizeEducation,
  normalizeCategory,
} = require("../constants/options");

const text = (v, max = 3000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Accepts an array, or a string split on `sep`.
function toList(v, sep, max = 50, itemMax = 400) {
  let arr = [];
  if (Array.isArray(v)) arr = v;
  else if (typeof v === "string") arr = v.split(sep);
  const out = [];
  for (const item of arr) {
    const s = String(item == null ? "" : item).trim().slice(0, itemMax);
    if (s && !out.includes(s)) out.push(s);
  }
  return out.slice(0, max);
}

function sanitizeScholarship(input = {}) {
  const errors = [];
  const data = {};

  data.name = text(input.name, 300);
  data.provider = text(input.provider, 300);
  if (!data.name) errors.push("Scholarship name is required.");
  if (!data.provider) errors.push("Provider is required.");

  const type = lower(input.providerType);
  data.providerType = PROVIDER_TYPES.includes(type) ? type : "other";

  data.description = text(input.description, 3000);
  data.academicCriteria = text(input.academicCriteria, 500);
  data.incomeCriteria = text(input.incomeCriteria, 500);

  // Education levels: normalise to UG / PG / Diploma ...
  data.educationLevels = [];
  for (const raw of toList(input.educationLevels, ",")) {
    const level = normalizeEducation(raw);
    if (!level) errors.push(`Unknown education level: "${raw}".`);
    else if (!data.educationLevels.includes(level)) data.educationLevels.push(level);
  }

  // Categories: stored lowercase ("open", "sc", ...)
  data.categories = [];
  for (const raw of toList(input.categories, ",")) {
    const cat = lower(normalizeCategory(raw) || raw);
    if (cat && !data.categories.includes(cat)) data.categories.push(cat);
  }

  // Genders: only "male" / "female"; empty = anyone
  data.genders = toList(input.genders, ",")
    .map(lower)
    .filter((g) => SCHOLARSHIP_GENDERS.includes(g));
  data.genders = [...new Set(data.genders)];

  data.fieldsOfStudy = toList(input.fieldsOfStudy, ",");
  const locations = toList(input.location, ",");
  data.location = locations.length ? locations : ["India"];

  data.eligibility = toList(input.eligibility, /\r?\n/);
  data.benefits = toList(input.benefits, /\r?\n/);
  data.documentsRequired = toList(input.documentsRequired, /\r?\n/);
  data.restrictions = toList(input.restrictions, /\r?\n/);

  // maxIncome: empty = no limit
  if (input.maxIncome === null || input.maxIncome === undefined || String(input.maxIncome).trim() === "") {
    data.maxIncome = null;
  } else {
    const n = Number(String(input.maxIncome).replace(/,/g, ""));
    if (!Number.isFinite(n) || n < 0) errors.push("Maximum income must be a positive number.");
    else data.maxIncome = Math.round(n);
  }

  const link = text(input.officialLink, 500);
  if (link && !/^https?:\/\//i.test(link)) errors.push("Official website must start with http:// or https://");
  else data.officialLink = link;

  if (typeof input.isActive === "boolean") data.isActive = input.isActive;

  if (input.markVerified === true) {
    data.lastVerified = new Date();
  } else if (input.lastVerified) {
    const d = new Date(input.lastVerified);
    if (!Number.isNaN(d.getTime())) data.lastVerified = d;
  }

  return { data, errors };
}

module.exports = { sanitizeScholarship };
