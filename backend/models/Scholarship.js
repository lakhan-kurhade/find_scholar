const mongoose = require("mongoose");

const scholarshipSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    provider: { type: String, required: true, trim: true },
    providerType: {
      type: String,
      lowercase: true,
      enum: ["government", "private", "psu", "international", "university", "other"],
      default: "other",
    },
    description: { type: String, trim: true },

    educationLevels: { type: [String], default: [] },
    fieldsOfStudy: { type: [String], default: [] },
    categories: { type: [{ type: String, lowercase: true, trim: true }], default: [] },
    genders: { type: [{ type: String, lowercase: true, enum: ["male", "female"] }], default: [] },

    maxIncome: { type: Number, default: null },
    academicCriteria: { type: String, trim: true },
    incomeCriteria: { type: String, trim: true },
    eligibility: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    documentsRequired: { type: [String], default: [] },
    restrictions: { type: [String], default: [] },

    location: { type: [String], default: ["India"] },
    officialLink: { type: String, trim: true },
    lastVerified: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Scholarship", scholarshipSchema);
