const express        = require("express");
const router         = express.Router();
const RazorpayCtrl   = require("./Razorpay_Controller");
const { authMiddleware } = require("../../middleware/Auth");

// ── Create order — PUBLIC: Flutter calls this before opening checkout ─────────
// No auth needed here — the order just needs amount + receipt
// POST /razorpay/create-order  Body: { amount, orderId }
router.post("/create-order", RazorpayCtrl.createOrder);

// ── Verify payment — protected ────────────────────────────────────────────────
router.post("/verify", authMiddleware, RazorpayCtrl.verifyPayment);

// ── Wallet top-up — protected (userId needed) ─────────────────────────────────
router.post("/wallet-topup",         authMiddleware, RazorpayCtrl.createWalletTopup);
router.post("/wallet-topup/confirm", authMiddleware, RazorpayCtrl.confirmWalletTopup);

// ── Webhook — no auth (called by Razorpay servers) ───────────────────────────
router.post("/webhook", RazorpayCtrl.webhook);

module.exports = router;
