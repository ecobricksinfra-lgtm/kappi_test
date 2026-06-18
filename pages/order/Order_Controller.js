const OrderService = require("./Order_Service");

// ─── POST /order/place ────────────────────────────────────────────────────────
exports.placeOrder = async (req, res) => {
  try {
    const {
      orderId,
      userId,
      order_type,
      payment_type,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      fcm_token,
    } = req.body;

    if (!orderId || !userId) {
      return res.status(400).json({ success: false, message: "orderId and userId are required." });
    }

    const order = await OrderService.placeOrder({
      orderId,
      userId,
      order_type,
      payment_type,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      fcm_token,
    });

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      data: order,
    });
  } catch (err) {
    const status = err.message.includes("verification failed") ? 400 : 500;
    return res.status(status).json({ success: false, message: err.message });
  }
};

// ─── GET /order/:orderId ──────────────────────────────────────────────────────
exports.getOrderById = async (req, res) => {
  try {
    const order = await OrderService.getOrderById(req.params.orderId);
    return res.status(200).json({ success: true, data: order });
  } catch (err) {
    const status = err.message === "Order not found." ? 404 : 500;
    return res.status(status).json({ success: false, message: err.message });
  }
};

// ─── GET /order/user/:userId ──────────────────────────────────────────────────
exports.getOrdersByUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 20;
    const result = await OrderService.getOrdersByUser(userId, page, limit);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /order/live ──────────────────────────────────────────────────────────
// Used by web admin kitchen view — shows active orders for a store
exports.getLiveOrders = async (req, res) => {
  try {
    const { storeId } = req.query;
    const orders = await OrderService.getLiveOrders(storeId);
    return res.status(200).json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /order/all ───────────────────────────────────────────────────────────
// Admin — all orders with filters
exports.getAllOrders = async (req, res) => {
  try {
    const { storeId, status, from, to, page, limit } = req.query;
    const result = await OrderService.getAllOrders({ storeId, status, from, to, page, limit });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PUT /order/:orderId/status ───────────────────────────────────────────────
exports.updateOrderStatus = async (req, res) => {
  try {
    const { orderId }   = req.params;
    const { newStatus } = req.body;

    if (!newStatus) {
      return res.status(400).json({ success: false, message: "newStatus is required." });
    }

    const order = await OrderService.updateOrderStatus(orderId, newStatus);
    return res.status(200).json({ success: true, message: `Order status updated to ${newStatus}.`, data: order });
  } catch (err) {
    const status = err.message.includes("Cannot move") ? 400
      : err.message === "Order not found." ? 404 : 500;
    return res.status(status).json({ success: false, message: err.message });
  }
};

// ─── POST /order/petpooja/callback ────────────────────────────────────────────
// PetPooja sends order status updates here — no auth (called by PetPooja servers)
exports.petpoojaCallback = async (req, res) => {
  try {
    const result = await OrderService.handlePetPoojaCallback(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
