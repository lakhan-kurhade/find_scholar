// Shared option lists + normalizers used by the matcher, sanitizer and routes.

const lower = (v) => String(v == null ? "" : v).trim().toLowerCase();

const EDUCATION_LEVELS = ["10th", "12th", "Diploma", "UG", "PG", "PhD"];
const PROVIDER_TYPES = ["government", "private", "psu", "international", "university", "other"];
const SCHOLARSHIP_CATEGORIES = ["open", "sc", "st", "obc", "vjnt", "sbc", "ews", "minority"];
const SCHOLARSHIP_GENDERS = ["male", "female"];
const USER_GENDERS = ["Male", "Female", "Prefer not to say"];

// Returns one of EDUCATION_LEVELS, or null if unknown.
function normalizeEducation(value) {
  const t = lower(value);
  if (!t) return null;
  if (/phd|ph\.d|doctor/.test(t)) return "PhD";
  if (/post\s*-?\s*graduat|\bpg\b|master|\bmba\b|m\.?tech/.test(t)) return "PG";
  if (/under\s*-?\s*graduat|\bug\b|bachelor|b\.?tech|\bgraduat/.test(t)) return "UG";
  if (/diploma|polytechnic/.test(t)) return "Diploma";
  if (/\b12(th)?\b|\bxii\b|\bhsc\b|intermediate/.test(t)) return "12th";
  if (/\b10(th)?\b|\bssc\b|^matric(ulation)?$/.test(t)) return "10th";
  return null;
}

// Returns "Open", "SC", "ST", "OBC", "VJNT", "SBC", "EWS", "Minority" or null.
function normalizeCategory(value) {
  const t = lower(value).replace(/[^a-z]/g, "");
  if (!t) return null;
  if (["open", "general", "gen", "unreserved", "all"].includes(t)) return "Open";
  if (["sc", "scheduledcaste"].includes(t)) return "SC";
  if (["st", "scheduledtribe"].includes(t)) return "ST";
  if (["obc", "otherbackwardclass", "otherbackwardclasses"].includes(t)) return "OBC";
  if (["vjnt", "vj", "nt", "nta", "ntb", "ntc", "ntd", "vjnta"].includes(t)) return "VJNT";
  if (t === "sbc") return "SBC";
  if (t === "ews") return "EWS";
  if (t === "minority") return "Minority";
  return null;
}

// Returns "Male", "Female" or null ("Prefer not to say", "Other", empty).
function normalizeGender(value) {
  const t = lower(value);
  if (/^(female|f|woman|women|girl|girls)$/.test(t)) return "Female";
  if (/^(male|m|man|men|boy|boys)$/.test(t)) return "Male";
  return null;
}

module.exports = {
  lower,
  EDUCATION_LEVELS,
  PROVIDER_TYPES,
  SCHOLARSHIP_CATEGORIES,
  SCHOLARSHIP_GENDERS,
  USER_GENDERS,
  normalizeEducation,
  normalizeCategory,
  normalizeGender,
};
