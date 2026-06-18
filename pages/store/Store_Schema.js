const mongoose = require("mongoose");

const storeSchema = new mongoose.Schema(
  {
    storeId: { type: String, unique: true },

    store_name: { type: String, trim: true },

    city: { type: String, trim: true },

    address: { type: String, trim: true },

    store_number: { type: Number },

    opening_hours: { type: String, trim: true },

    status: { type: String, default: "Active" },

    latitude: { type: Number, required: true },

    longitude: { type: Number, required: true },

    // Issue #4: COD toggle — admin can enable/disable Cash on Delivery per store
    cod_enabled: { type: Boolean, default: true },

    // ─── PetPooja Integration ─────────────────────────────────────────────────
    petpooja_api_key:          { type: String, default: null },
    petpooja_outlet_id:        { type: String, default: null },
    petpooja_restaurant_id:    { type: String, default: null },
    fcm_topic:                 { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Store", storeSchema);
