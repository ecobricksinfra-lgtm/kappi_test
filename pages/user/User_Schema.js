const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    userId:       { type: String, required: true, unique: true, trim: true },
    user_name:    { type: String, trim: true, default: null },
    user_img:     { type: String },
    phone:        { type: String, required: true, unique: true, trim: true },
    email:        { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    wallet_balance: { type: Number, default: 0 },

    // ── Membership ──────────────────────────────────────────────────────
    membership_type:  { type: String, default: "Standard" },          // plan_name or "Standard"
    membership_planId:{ type: String, default: null },                 // planId ref
    membership_expiry:{ type: Date,   default: null },
    royalty_points:   { type: Number, default: 0 },                   // cumulative loyalty pts

    // ── Location / store ────────────────────────────────────────────────
    store: { type: String, default: null },
    address: [
      {
        location_name: { type: String, default: null, trim: true },
        contact_number:{ type: String, default: null, trim: true },
        address_line1: { type: String, default: null, trim: true },
        address_line2: { type: String, default: null, trim: true },
        city:          { type: String, default: null, trim: true },
        state:         { type: String, default: null, trim: true },
        pin_code:      { type: String, default: null, trim: true },
        is_default:    { type: Boolean },
      },
    ],
    current_location: {
      latitude:   { type: Number, default: null },
      longitude:  { type: Number, default: null },
      updated_at: { type: Date,   default: null },
    },
    status: { type: String, default: "Active" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", UserSchema);
