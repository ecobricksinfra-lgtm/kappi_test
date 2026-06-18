const mongoose = require("mongoose");

const userSubscriptionSchema = new mongoose.Schema(
  {
    subscriptionId: { type: String, unique: true, required: true },  // SUB-001
    userId:         { type: String, required: true, ref: "User" },
    planId:         { type: String, required: true },                 // planId like PLN-001
    plan_name:      { type: String, required: true },                 // denormalised
    plan_price:     { type: Number, required: true },
    royalty_points_per_order: { type: Number, default: 0 },
    start_date:     { type: Date,   required: true },
    expiry_date:    { type: Date,   required: true },
    status:         { type: String, enum: ["Active","Expired","Cancelled"], default: "Active" },
    payment_method: { type: String, default: "Manual" },             // Razorpay / Manual / Wallet
    payment_ref:    { type: String, default: null },                  // transaction ID
    subscribed_by:  { type: String, default: "Admin" },              // who assigned it
  },
  { timestamps: true }
);

// Auto-expire: if expiry_date < now, treat as Expired
userSubscriptionSchema.virtual("is_expired").get(function () {
  return this.expiry_date < new Date();
});

module.exports = mongoose.models.UserSubscription ||
  mongoose.model("UserSubscription", userSubscriptionSchema);
