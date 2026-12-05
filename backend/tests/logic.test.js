// Run: node tests/logic.test.js   (no database needed)
const assert = require("assert");
const { matchScholarships, incomeBand, checkIncome } = require("../utils/matcher");
const { sanitizeScholarship } = require("../utils/sanitize");
const { normalizeEducation, normalizeCategory, normalizeGender } = require("../constants/options");

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log("  ✓", name); }
  catch (e) { console.error("  ✗", name, "\n   ", e.message); process.exitCode = 1; }
};

const student = {
  educationLevel: "UG", fieldOfStudy: "Information Technology", course: "B.E. IT",
  state: "Maharashtra", category: "OBC", gender: "Male", annualIncome: "₹2.5 - ₹5 Lakh",
};
const base = { name: "X", provider: "P", educationLevels: ["UG"], categories: ["open"], genders: [], fieldsOfStudy: [], location: ["India"], maxIncome: null };

console.log("normalizers");
test("education", () => {
  assert.strictEqual(normalizeEducation("Undergraduate (UG)"), "UG");
  assert.strictEqual(normalizeEducation("Post Graduate"), "PG");
  assert.strictEqual(normalizeEducation("12th"), "12th");
});
test("category", () => {
  assert.strictEqual(normalizeCategory("General"), "Open");
  assert.strictEqual(normalizeCategory("VJ/NT"), "VJNT");
});
test("gender", () => {
  assert.strictEqual(normalizeGender("Female"), "Female");
  assert.strictEqual(normalizeGender("Prefer not to say"), null);
});

console.log("income");
test("bands", () => {
  assert.deepStrictEqual(incomeBand("Below ₹1 Lakh"), { min: 0, max: 100000 });
  assert.deepStrictEqual(incomeBand("₹1 - ₹2.5 Lakh"), { min: 100000, max: 250000 });
});
test("limits", () => {
  assert.strictEqual(checkIncome({ maxIncome: 250000 }, student), "no");
  assert.strictEqual(checkIncome({ maxIncome: 400000 }, student), "maybe");
  assert.strictEqual(checkIncome({ maxIncome: 800000 }, student), "ok");
  assert.strictEqual(checkIncome({ maxIncome: null }, student), "ok");
});

console.log("matching");
test("open scheme matches", () => assert.strictEqual(matchScholarships(student, [base]).length, 1));
test("wrong education removed", () => assert.strictEqual(matchScholarships(student, [{ ...base, educationLevels: ["PG"] }]).length, 0));
test("girls-only removed for male", () => assert.strictEqual(matchScholarships(student, [{ ...base, genders: ["female"] }]).length, 0));
test("other category removed", () => assert.strictEqual(matchScholarships(student, [{ ...base, categories: ["sc"] }]).length, 0));
test("own category kept + ranked higher", () => {
  const r = matchScholarships(student, [base, { ...base, name: "Y", categories: ["obc"] }]);
  assert.strictEqual(r[0].name, "Y");
});
test("other state removed", () => assert.strictEqual(matchScholarships(student, [{ ...base, location: ["Kerala", "India"] }]).length, 0));
test("income over limit removed", () => assert.strictEqual(matchScholarships(student, [{ ...base, maxIncome: 100000 }]).length, 0));

console.log("sanitize");
test("form payload cleaned", () => {
  const { data, errors } = sanitizeScholarship({
    name: " A ", provider: "B", providerType: "Government", educationLevels: ["Undergraduate"],
    categories: ["OPEN"], genders: ["Female"], maxIncome: "250000", location: "Maharashtra, India",
    eligibility: "one\ntwo\n", officialLink: "https://x.gov.in", markVerified: true,
  });
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(data.name, "A");
  assert.strictEqual(data.providerType, "government");
  assert.deepStrictEqual(data.educationLevels, ["UG"]);
  assert.deepStrictEqual(data.categories, ["open"]);
  assert.deepStrictEqual(data.genders, ["female"]);
  assert.strictEqual(data.maxIncome, 250000);
  assert.deepStrictEqual(data.location, ["Maharashtra", "India"]);
  assert.deepStrictEqual(data.eligibility, ["one", "two"]);
  assert.ok(data.lastVerified instanceof Date);
});
test("bad input rejected", () => {
  assert.ok(sanitizeScholarship({ provider: "B" }).errors.length > 0);
  assert.ok(sanitizeScholarship({ name: "A", provider: "B", officialLink: "ftp://x" }).errors.length > 0);
  assert.ok(sanitizeScholarship({ name: "A", provider: "B", maxIncome: "abc" }).errors.length > 0);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
