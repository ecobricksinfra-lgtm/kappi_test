const express    = require("express");
const router     = express.Router();
const OrderCtrl  = require("./Order_Controller");
const { authMiddleware } = require("../../middleware/Auth");

// ── Public (no auth) ─────────────────────────────────────────────────────────
// PetPooja calls this — must be public (PetPooja doesn't send our JWT)
router.post("/petpooja/callback", OrderCtrl.petpoojaCallback);

// ── Protected (require JWT) ──────────────────────────────────────────────────

// Place an order (after Razorpay payment)
// POST /order/place
// Body: { orderId, userId, order_type, payment_type, razorpay_order_id, razorpay_payment_id, razorpay_signature, fcm_token }
router.post("/place", OrderCtrl.placeOrder); // userId+orderId validated in service

// Live orders for kitchen / admin dashboard
// GET /order/live?storeId=STO-1
router.get("/live", authMiddleware, OrderCtrl.getLiveOrders);

// All orders with filters (admin)
// GET /order/all?storeId=&status=&from=&to=&page=&limit=
router.get("/all", authMiddleware, OrderCtrl.getAllOrders);

// Order history for a user (Flutter My Orders screen)
// GET /order/user/:userId?page=1&limit=20
router.get("/user/:userId", OrderCtrl.getOrdersByUser); // public

// Single order details + status (Flutter Order Tracking screen)
// GET /order/:orderId
router.get("/:orderId", OrderCtrl.getOrderById); // public — orderId is unguessable

// Update order status (admin/kitchen)
// PUT /order/:orderId/status
// Body: { newStatus: "Preparing" | "Ready" | "Delivered" | "Cancelled" }
router.put("/:orderId/status", authMiddleware, OrderCtrl.updateOrderStatus);

module.exports = router;
