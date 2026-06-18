const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const ScratchCardSchema = new mongoose.Schema(
  {
    cardId: {
      type:    String,
      unique:  true,
      default: () => "SC" + uuidv4().replace(/-/g, "").substring(0, 8).toUpperCase(),
    },

    // Partner brand info
    brand_name:        { type: String, required: true, trim: true },
    brand_logo_url:    { type: String, default: null },
    brand_description: { type: String, default: null },

    // Offer details
    offer_title:       { type: String, required: true, trim: true },
    offer_description: { type: String, required: true },
    offer_type: {
      type: String,
      enum: ["discount_percent", "discount_flat", "free_item", "cashback"],
      required: true,
    },
    offer_value: {
      type:     Number,
      required: true,
      min:      0,
    },

    // Eligibility rules
    min_order_amount:  { type: Number, default: 0 },     // min order ₹ to earn this card
    max_cards_per_user: { type: Number, default: 1 },    // how many times one user can get it
    total_cards:       { type: Number, default: null },   // null = unlimited
    cards_issued:      { type: Number, default: 0 },

    // Validity
    valid_from:        { type: Date, default: Date.now },
    valid_until:       { type: Date, required: true },    // absolute expiry

    // Status
    status: {
      type:    String,
      enum:    ["Active", "Inactive", "Expired"],
      default: "Active",
    },

    created_by: { type: String, default: null }, // memberId
  },
  { timestamps: true }
);

// Auto-expire: if valid_until is past, mark Expired on fetch
ScratchCardSchema.pre("find", function () {
  this.where({ valid_until: { $gte: new Date() } }).or([
    { status: "Expired" },
    { valid_until: { $gte: new Date() } },
  ]);
});

module.exports = mongoose.model("ScratchCard", ScratchCardSchema);
