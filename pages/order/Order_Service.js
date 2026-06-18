const crypto = require("crypto");
const Order       = require("./Order_Schema");
const Cart        = require("../cart/Cart_Model");
const Store       = require("../store/Store_Schema");
const User        = require("../user/User_Schema");
const WalletService = require("../wallets/Wallets_Service");
const { pushOrderToPetPooja } = require("./PetPooja_Service");
const { sendPushNotification } = require("../../utils/Firebase_Admin");
const MembershipPlan = require("../membership/Membership_Schema");

// ─── 1. Place Order ───────────────────────────────────────────────────────────
/**
 * Converts a Cart document into a confirmed Order.
 * Called after Razorpay payment is verified.
 *
 * @param {object} params
 * @param {string} params.orderId              - Cart/Order ID (ORD-N)
 * @param {string} params.userId               - User placing the order
 * @param {string} params.order_type           - "dine-in" | "takeaway"
 * @param {string} params.payment_type         - "razorpay" | "wallet" | "cash"
 * @param {string} params.razorpay_order_id    - From Razorpay
 * @param {string} params.razorpay_payment_id  - From Razorpay
 * @param {string} params.razorpay_signature   - From Razorpay
 * @param {string} params.fcm_token            - Customer device FCM token
 */
exports.placeOrder = async (params) => {
  const {
    orderId,
    userId,
    order_type      = "takeaway",
    payment_type    = "razorpay",
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    fcm_token,
  } = params;

  // Step 1 — Find the cart
  const cart = await Cart.findOne({ orderId, userId, order_status: "Cart" });
  if (!cart) throw new Error("Cart not found or already placed.");

  if (!cart.order_details || cart.order_details.length === 0) {
    throw new Error("Cart is empty. Add items before placing order.");
  }

  // Step 2 — Verify Razorpay signature (skip for wallet/cash)
  if (payment_type === "razorpay") {
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Razorpay payment details are required.");
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      throw new Error("Payment verification failed. Invalid signature.");
    }
  }

  // Step 3 — Deduct from wallet if payment_type is wallet
  if (payment_type === "wallet") {
    const user = await User.findOne({ userId });
    if (!user) throw new Error("User not found.");
    if (user.wallet_balance < cart.grand_total) {
      throw new Error("Insufficient wallet balance.");
    }
    // Deduct from wallet balance
    user.wallet_balance -= cart.grand_total;
    await user.save();

    // Record wallet transaction
    await WalletService.createWallet({
      userId,
      name:            `Order ${orderId}`,
      amount:          cart.grand_total,
      transactionType: "debit",
      paymentType:     "upi",
      transactionId:   `WAL-${orderId}-${Date.now()}`,
      description:     `Payment for order ${orderId}`,
    });
  }

  // Step 4 — Get the user's store (with fallback to first active store)
  const user = await User.findOne({ userId });
  let storeId = user?.store || cart.storeId || null;

  if (!storeId) {
    const firstStore = await Store.findOne({ status: "Active" });
    if (!firstStore) throw new Error("No active store found. Contact support.");
    storeId = firstStore.storeId;
    if (user) { user.store = storeId; await user.save(); }
  }

  let store = await Store.findOne({ storeId });
  if (!store) {
    store = await Store.findOne({ status: "Active" });
    if (!store) throw new Error("No active store found.");
    storeId = store.storeId;
  }

  // Step 5 — Create the Order document
  const order = new Order({
    orderId,
    userId,
    storeId,
    order_type,
    order_status:     "Confirmed",
    order_details:    cart.order_details,
    order_note:       cart.order_note,
    address:          cart.address,
    sub_total_amount: cart.sub_total_amount,
    discount:         cart.discount,
    grand_total:      cart.grand_total,
    offer_code:       cart.offer_code || null,
    payment_type,
    payment_status:   "SUCCESS",
    razorpay_order_id:   razorpay_order_id   || null,
    razorpay_payment_id: razorpay_payment_id || null,
    razorpay_signature:  razorpay_signature  || null,
    fcm_token: fcm_token || null,
  });

  await order.save();

  // Step 6 — Mark cart as Confirmed (so it won't be fetched as active cart)
  cart.order_status = "Confirmed";
  cart.payment_type    = payment_type;
  cart.payment_status  = "SUCCESS";
  cart.transaction_id  = razorpay_payment_id || `WAL-${orderId}`;
  await cart.save();

  // Step 7 — Push order to PetPooja for the correct store's kitchen
  const petpoojaResult = await pushOrderToPetPooja(order, store);
  if (petpoojaResult.success && petpoojaResult.petpooja_order_id) {
    order.petpooja_order_id = petpoojaResult.petpooja_order_id;
    await order.save();
  }

  // Step 8 — Send FCM push notification to customer
  if (fcm_token) {
    try {
      await sendPushNotification(
        fcm_token,
        "Order Confirmed! ☕",
        `Your order ${orderId} has been placed. We're preparing it now.`,
        { orderId, order_status: "Confirmed" }
      );
    } catch (fcmErr) {
      console.warn("FCM push failed (non-fatal):", fcmErr.message);
    }
  }

  // ─── Step 9: Award royalty points based on membership plan ─────────────────
  try {
    const orderUser = await User.findOne({ userId });
    if (orderUser?.membership_planId) {
      const plan = await MembershipPlan.findOne({ planId: orderUser.membership_planId, status: "Active" });
      if (plan) {
        let pts = 0;
        if (plan.royalty_points_per_rupee > 0) {
          // Issue #3: points based on order value (new)
          pts = Math.floor(order.grand_total * plan.royalty_points_per_rupee);
        } else if (plan.royalty_points_per_order > 0) {
          // legacy: fixed points per order
          pts = plan.royalty_points_per_order;
        }
        if (pts > 0) {
          await User.updateOne({ userId }, { $inc: { royalty_points: pts } });
          console.log(`✓ Awarded ${pts} royalty points to ${userId} for order ${orderId}`);
        }
      }
    }
  } catch (royaltyErr) {
    console.warn("Royalty points award failed (non-fatal):", royaltyErr.message);
  }

  return order;
};

// ─── 2. Get Order By ID ───────────────────────────────────────────────────────
exports.getOrderById = async (orderId) => {
  const order = await Order.findOne({ orderId });
  if (!order) throw new Error("Order not found.");
  return order;
};

// ─── 3. Get Order History for a User ─────────────────────────────────────────
exports.getOrdersByUser = async (userId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const orders = await Order.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  const total = await Order.countDocuments({ userId });
  return { orders, total, page, pages: Math.ceil(total / limit) };
};

// ─── 4. Get Live/Active Orders (for kitchen & admin dashboard) ────────────────
exports.getLiveOrders = async (storeId) => {
  const filter = {
    order_status: { $in: ["Confirmed", "Preparing", "Ready"] },
  };
  if (storeId) filter.storeId = storeId;

  return await Order.find(filter).sort({ createdAt: 1 }); // oldest first for kitchen
};

// ─── 5. Get All Orders with filters (admin) ───────────────────────────────────
exports.getAllOrders = async ({ storeId, status, from, to, page = 1, limit = 50 }) => {
  const filter = {};
  if (storeId) filter.storeId = storeId;
  if (status)  filter.order_status = status;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to)   filter.createdAt.$lte = new Date(to);
  }

  const skip   = (page - 1) * limit;
  const orders = await Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit);
  const total  = await Order.countDocuments(filter);

  return { orders, total, page, pages: Math.ceil(total / limit) };
};

// ─── 6. Update Order Status (by admin or kitchen staff) ───────────────────────
const STATUS_FLOW = {
  Confirmed: ["Preparing", "Cancelled"],
  Preparing: ["Ready",     "Cancelled"],
  Ready:     ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};

exports.updateOrderStatus = async (orderId, newStatus) => {
  const order = await Order.findOne({ orderId });
  if (!order) throw new Error("Order not found.");

  const allowed = STATUS_FLOW[order.order_status] || [];
  if (!allowed.includes(newStatus)) {
    throw new Error(
      `Cannot move order from "${order.order_status}" to "${newStatus}". Allowed: ${allowed.join(", ") || "none"}`
    );
  }

  order.order_status = newStatus;
  await order.save();

  // Send FCM push to customer
  if (order.fcm_token) {
    const messages = {
      Preparing: { title: "Preparing your order 👨‍🍳", body: `Order ${orderId} is being prepared.` },
      Ready:     { title: "Order Ready! 🎉",           body: `Order ${orderId} is ready for pickup.` },
      Delivered: { title: "Order Delivered ✅",         body: `Order ${orderId} has been delivered. Enjoy!` },
      Cancelled: { title: "Order Cancelled",            body: `Order ${orderId} has been cancelled.` },
    };
    const msg = messages[newStatus];
    if (msg) {
      try {
        await sendPushNotification(order.fcm_token, msg.title, msg.body, {
          orderId,
          order_status: newStatus,
        });
      } catch (fcmErr) {
        console.warn("FCM push failed (non-fatal):", fcmErr.message);
      }
    }
  }

  return order;
};

// ─── 7. Handle PetPooja Callback ──────────────────────────────────────────────
/**
 * PetPooja sends status updates to POST /order/petpooja/callback
 * Map PetPooja statuses to our internal statuses
 */
const PETPOOJA_STATUS_MAP = {
  ACCEPTED:   "Preparing",
  PREPARING:  "Preparing",
  DISPATCHED: "Ready",
  DELIVERED:  "Delivered",
  CANCELLED:  "Cancelled",
  REJECTED:   "Cancelled",
};

exports.handlePetPoojaCallback = async (payload) => {
  const { order_id: petpoojaOrderId, status: petpoojaStatus } = payload;

  if (!petpoojaOrderId || !petpoojaStatus) {
    throw new Error("order_id and status are required in PetPooja callback.");
  }

  // Find order by PetPooja order ID
  const order = await Order.findOne({ petpooja_order_id: petpoojaOrderId });
  if (!order) {
    // May have been pushed before petpooja_order_id was saved — try matching by orderId
    console.warn(`PetPooja callback: no order found for petpooja_order_id ${petpoojaOrderId}`);
    return { success: false, message: "Order not found" };
  }

  const newStatus = PETPOOJA_STATUS_MAP[petpoojaStatus.toUpperCase()];
  if (!newStatus) {
    console.warn(`PetPooja unknown status: ${petpoojaStatus}`);
    return { success: true, message: "Status not mapped — ignored" };
  }

  // Update order status (skip flow validation for PetPooja — it's authoritative)
  order.order_status = newStatus;
  await order.save();

  // FCM push to customer
  if (order.fcm_token) {
    const msgs = {
      Preparing: { title: "Preparing your order 👨‍🍳", body: `Your order ${order.orderId} is being prepared!` },
      Ready:     { title: "Order Ready! 🎉",           body: `Your order ${order.orderId} is ready for pickup.` },
      Delivered: { title: "Order Delivered ✅",         body: `Your order ${order.orderId} has been delivered!` },
      Cancelled: { title: "Order Cancelled",            body: `Your order ${order.orderId} was cancelled.` },
    };
    const msg = msgs[newStatus];
    if (msg) {
      try {
        await sendPushNotification(order.fcm_token, msg.title, msg.body, {
          orderId: order.orderId, order_status: newStatus,
        });
      } catch (e) {
        console.warn("FCM push failed:", e.message);
      }
    }
  }

  return { success: true, order };
};
