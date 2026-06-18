const crypto = require("crypto");

// Lazily initialise Razorpay so server doesn't crash if keys aren't set yet
let razorpayInstance = null;

const getRazorpay = () => {
  if (razorpayInstance) return razorpayInstance;

  const Razorpay = require("razorpay");
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay keys not configured in .env");
  }

  razorpayInstance = new Razorpay({
    key_id:     process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

  return razorpayInstance;
};

// ─── 1. Create Razorpay Order ────────────────────────────────────────────────
/**
 * Called before showing the Razorpay checkout sheet in Flutter.
 * Flutter gets the razorpay_order_id from this response, opens the SDK,
 * customer pays, Flutter gets back payment_id + signature → passes to /order/place
 *
 * @param {number} amount   - Amount in PAISE (rupees × 100)
 * @param {string} receipt  - Your orderId e.g. "ORD-42"
 * @param {object} notes    - Optional metadata
 */
exports.createOrder = async (amount, receipt, notes = {}) => {
  const razorpay = getRazorpay();

  const options = {
    amount:   Math.round(amount * 100), // convert rupees → paise
    currency: "INR",
    receipt,
    notes,
  };

  const order = await razorpay.orders.create(options);
  return order;
};

// ─── 2. Verify Payment Signature ─────────────────────────────────────────────
/**
 * Verifies that the payment_id + signature came from Razorpay and weren't tampered.
 * Also used inside Order_Service.placeOrder — kept here for reuse.
 *
 * @returns {boolean}
 */
exports.verifySignature = (razorpay_order_id, razorpay_payment_id, razorpay_signature) => {
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  return expectedSignature === razorpay_signature;
};

// ─── 3. Verify Webhook Signature ─────────────────────────────────────────────
/**
 * Razorpay calls your webhook URL with a X-Razorpay-Signature header.
 * Validate it here before processing.
 */
exports.verifyWebhookSignature = (rawBody, signature) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return true; // skip in dev if webhook secret not configured

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  return expectedSignature === signature;
};

// ─── 4. Create Wallet Top-Up Order ───────────────────────────────────────────
/**
 * Same as createOrder but receipt prefixed with WAL- for identification.
 */
exports.createWalletTopupOrder = async (amount, userId) => {
  const receipt = `WAL-${userId}-${Date.now()}`;
  return await exports.createOrder(amount, receipt, { userId, type: "wallet_topup" });
};

// ─── 5. Fetch Razorpay Payment Details ───────────────────────────────────────
exports.fetchPayment = async (paymentId) => {
  const razorpay = getRazorpay();
  return await razorpay.payments.fetch(paymentId);
};
