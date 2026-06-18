const mongoose = require("mongoose");

const attractionSchema = new mongoose.Schema(
  {
    attractionID: { type: String, unique: true },

    // Core info
    title:       { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: {
      type: String,
      enum: ["Historical", "Nature", "Religious", "Adventure", "Shopping", "Food & Market", "Beach", "Museum", "Park", "Other"],
      default: "Other",
    },

    // Location
    city:      { type: String, required: true, trim: true },
    address:   { type: String, default: "" },
    latitude:  { type: Number, default: null },
    longitude: { type: Number, default: null },

    // Linked stores (which Kappi Stop outlets are nearby)
    linked_store: { type: [String], default: [] },

    // Visitor info
    preferred_for: {
      type: [String], // ["Couples", "Family", "Solo", "Groups", "Tourists"]
      default: [],
    },
    best_time_to_visit: { type: String, default: "" }, // e.g. "October to March, 6 AM – 8 PM"
    avg_visit_duration: { type: String, default: "" }, // e.g. "1–2 hours"
    entry_charges: {
      is_free:       { type: Boolean, default: true },
      adult_price:   { type: Number,  default: 0 },
      child_price:   { type: Number,  default: 0 },
      foreign_price: { type: Number,  default: 0 },
      notes:         { type: String,  default: "" },
    },

    // Facilities available
    facilities: {
      type: [String], // ["Parking", "Restrooms", "Food Stalls", "Guide Available", "Photography Allowed", "Wheelchair Access"]
      default: [],
    },

    // Tips & warnings
    tips: { type: String, default: "" },

    // Photos — array of URLs (admin pastes CDN/drive URLs)
    photos: { type: [String], default: [] },

    // Rating (can be set manually or averaged from reviews later)
    rating: { type: Number, default: 0, min: 0, max: 5 },

    // Status
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },

    added_on:   { type: Date, default: Date.now },
    created_by: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Attraction", attractionSchema);
