const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema({
  category_name: { type: String, required: true },
  category_img:  { type: String },
  type: {
    type:     [String],
    required: true,
  },
  // Which stores carry this category's products
  // Empty = available in all stores (backward compatible)
  assigned_stores: {
    type:    [String],
    default: [],
  },
});

const Category = mongoose.model("Category", categorySchema);
module.exports = Category;
