const mongoose = require("mongoose");

const planBenefitSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const membershipPlanSchema = new mongoose.Schema(
  {
    planId:            { type: String, unique: true, required: true },
    plan_name:         { type: String, required: true, trim: true, unique: true },
    plan_description:  { type: String, required: true, trim: true },
    plan_img:          { type: String, default: null },
    price:             { type: Number, required: true, min: 0 },
    validity_days:     { type: Number, required: true, min: 1 },

    // ── Royalty Points — Issue #3 ─────────────────────────────────────────────
    // Fixed points per order (original field — kept for backward compat)
    royalty_points_per_order: { type: Number, default: 0, min: 0 },

    // Points per ₹ spent (new) — if > 0, overrides per_order calculation
    // e.g. 0.1 = 1 point per ₹10 spent, 1.0 = 1 point per ₹1 spent
    royalty_points_per_rupee: { type: Number, default: 0, min: 0 },

    plan_benefits:        { type: [planBenefitSchema], default: [] },
    terms_and_conditions: { type: String, default: "" },
    cancellation_policy:  { type: String, default: "" },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.MembershipPlan ||
  mongoose.model("MembershipPlan", membershipPlanSchema);
