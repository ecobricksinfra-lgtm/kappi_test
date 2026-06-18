const mongoose = require("mongoose");

const WalletsSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    currentBalance: {
      type: Number,
      required: true,
      default: 0,
    },
    amount: {
      type: Number,
      required: true,
    },
    transactionType: {
      type: String,
      required: true,
    },
    paymentType: {
      type: String,
      enum: ["cash", "card", "upi", "netbanking"],
      required: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },
    description: {
      type: String,
    },
    dateTime: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Wallets", WalletsSchema);
