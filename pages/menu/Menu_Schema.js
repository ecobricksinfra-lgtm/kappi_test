const mongoose = require("mongoose");

const menuSchema = new mongoose.Schema(
  {
    productId:       { type: String },
    product_name:    { type: String },
    product_img:     { type: String },
    description:     { type: String },
    category:        { type: String },
    type:            { type: String },
    price:           { type: Number },
    available_store: { type: [String] },
    last_updated:    { type: Date, default: Date.now },
    status:          { type: String },

    // Issue #6: Combo & Tags feature
    // Tags shown as badge overlays on product cards
    // e.g. ['BESTSELLER', 'NEW', 'COMBO', 'POPULAR', 'SPICY', 'MUST TRY']
    tags: {
      type: [String],
      default: [],
    },

    // If true, this product is a combo of multiple items
    is_combo: {
      type: Boolean,
      default: false,
    },

    // Items included in the combo (for display in product detail page)
    combo_items: {
      type: [
        {
          productId:    { type: String },
          product_name: { type: String },
          product_img:  { type: String, default: null },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const Menu = mongoose.model("Menu", menuSchema);
module.exports = Menu;
