const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    productId:    { type: String, required: true },
    product_name: { type: String, required: true },
    product_img:  { type: String, default: null },
    price:        { type: Number, required: true },
    count:        { type: Number, required: true },
    total:        { type: Number, required: true },
    add_ons:      { type: Array, default: [] },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    // ─── Identifiers ────────────────────────────────────────────────────────
    orderId:   { type: String, required: true, unique: true }, // ORD-N (same as Cart orderId)
    userId:    { type: String, required: true },
    storeId:   { type: String, required: true }, // determines which PetPooja outlet gets the order

    // ─── Order Details ───────────────────────────────────────────────────────
    order_type:    { type: String, enum: ["dine-in", "takeaway"], default: "takeaway" },
    order_status:  {
      type: String,
      enum: ["Pending", "Confirmed", "Preparing", "Ready", "Delivered", "Cancelled"],
      default: "Pending",
    },
    order_details: [orderItemSchema],
    order_note:    { type: String, default: null },
    address:       { type: String, default: null },

    // ─── Pricing ─────────────────────────────────────────────────────────────
    sub_total_amount: { type: Number, default: 0 },
    discount:         { type: Number, default: 0 },
    grand_total:      { type: Number, default: 0 },
    offer_code:       { type: String, default: null },

    // ─── Payment ─────────────────────────────────────────────────────────────
    payment_type:   { type: String, enum: ["razorpay", "wallet", "cash"], default: "razorpay" },
    payment_status: { type: String, enum: ["PENDING", "SUCCESS", "FAILED"], default: "PENDING" },

    // Razorpay fields — set after payment
    razorpay_order_id:   { type: String, default: null },
    razorpay_payment_id: { type: String, default: null },
    razorpay_signature:  { type: String, default: null },

    // ─── PetPooja ────────────────────────────────────────────────────────────
    // Returned by PetPooja API when order is pushed — used to match callbacks
    petpooja_order_id: { type: String, default: null },

    // ─── FCM ─────────────────────────────────────────────────────────────────
    // Snapshot of customer's FCM token at order time — used for push notifications
    fcm_token: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
