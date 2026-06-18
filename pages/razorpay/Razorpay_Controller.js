const RazorpayService = require("./Razorpay_Service");
const WalletService   = require("../wallets/Wallets_Service");
const User            = require("../user/User_Schema");

// ─── POST /razorpay/create-order ─────────────────────────────────────────────
/**
 * Flutter calls this BEFORE opening the Razorpay checkout sheet.
 * Body: { amount: 250, orderId: "ORD-42" }
 * Returns: { razorpay_order_id, amount, currency, key_id }
 */
exports.createOrder = async (req, res) => {
  try {
    const { amount, orderId } = req.body;

    if (!amount || !orderId) {
      return res.status(400).json({ success: false, message: "amount and orderId are required." });
    }
    if (amount <= 0) {
      return res.status(400).json({ success: false, message: "Amount must be greater than 0." });
    }

    const order = await RazorpayService.createOrder(amount, orderId, { orderId });

    return res.status(200).json({
      success: true,
      razorpay_order_id: order.id,
      amount:            order.amount,  // in paise
      currency:          order.currency,
      key_id:            process.env.RAZORPAY_KEY_ID, // Flutter needs this to init SDK
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /razorpay/verify ────────────────────────────────────────────────────
/**
 * Standalone payment verification endpoint.
 * Used when you need to verify a payment independently (e.g. webhook backup).
 * For order placement, verification happens inside Order_Service.placeOrder directly.
 *
 * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 */
exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "All Razorpay fields are required." });
    }

    const isValid = RazorpayService.verifySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isValid) {
      return res.status(400).json({ success: false, message: "Payment verification failed." });
    }

    return res.status(200).json({ success: true, message: "Payment verified successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /razorpay/wallet-topup ─────────────────────────────────────────────
/**
 * Step 1: Create a Razorpay order for wallet recharge.
 * Flutter opens checkout → customer pays → Flutter calls POST /razorpay/wallet-topup/confirm
 *
 * Body: { userId, amount }
 */
exports.createWalletTopup = async (req, res) => {
  try {
    const { userId, amount } = req.body;
    if (!userId || !amount) {
      return res.status(400).json({ success: false, message: "userId and amount are required." });
    }

    const order = await RazorpayService.createWalletTopupOrder(amount, userId);

    return res.status(200).json({
      success: true,
      razorpay_order_id: order.id,
      amount:            order.amount,
      currency:          order.currency,
      key_id:            process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /razorpay/wallet-topup/confirm ─────────────────────────────────────
/**
 * Step 2: After Flutter payment succeeds, verify + credit wallet.
 * Body: { userId, amount, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 */
exports.confirmWalletTopup = async (req, res) => {
  try {
    const { userId, amount, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!userId || !amount || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    // Verify signature
    const isValid = RazorpayService.verifySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );
    if (!isValid) {
      return res.status(400).json({ success: false, message: "Payment verification failed." });
    }

    // Credit wallet
    await WalletService.createWallet({
      userId,
      name:            "Wallet Top-Up",
      amount,
      transactionType: "credit",
      paymentType:     "upi",
      transactionId:   razorpay_payment_id,
      description:     `Wallet recharge via Razorpay`,
    });

    // Update user.wallet_balance
    const user = await User.findOne({ userId });
    if (user) {
      user.wallet_balance += amount;
      await user.save();
    }

    return res.status(200).json({
      success: true,
      message: `₹${amount} added to wallet successfully.`,
      new_balance: user?.wallet_balance,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /razorpay/webhook ───────────────────────────────────────────────────
/**
 * Razorpay sends payment events here — acts as a backup to Flutter's confirmation.
 * Configure webhook URL in Razorpay Dashboard → Settings → Webhooks
 * Select events: payment.captured, payment.failed
 */
exports.webhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const rawBody   = JSON.stringify(req.body);

    const isValid = RazorpayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return res.status(400).json({ success: false, message: "Invalid webhook signature." });
    }

    const { event, payload } = req.body;

    if (event === "payment.captured") {
      // Payment was captured — log it. Order placement is handled by Flutter flow.
      console.log("✅ Razorpay webhook: payment.captured", payload?.payment?.entity?.id);
    } else if (event === "payment.failed") {
      console.warn("❌ Razorpay webhook: payment.failed", payload?.payment?.entity?.id);
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
