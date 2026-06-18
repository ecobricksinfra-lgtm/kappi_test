const Order       = require("../order/Order_Schema");
const User        = require("../user/User_Schema");
const UserSub     = require("../membership/UserSubscription_Schema");
const ScratchCard = require("../scratch_card/ScratchCard_Schema");

// GET /notification/all
// Returns recent business-critical notifications sorted newest first
exports.getNotifications = async (req, res) => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);   // last 30 days

    const notifications = [];

    // ── 1. New orders (last 30 days) ─────────────────────────────────────────
    const recentOrders = await Order.find({ createdAt: { $gte: since } })
      .sort({ createdAt: -1 }).limit(20).select("orderId total_amount status createdAt store_id");

    recentOrders.forEach(o => {
      notifications.push({
        id:      `order-${o._id}`,
        type:    "order",
        title:   "New Order Placed",
        message: `Order #${o.orderId} — ₹${o.total_amount?.toFixed(2) || "0"} at ${o.store_id || "store"}`,
        status:  o.status,
        time:    o.createdAt,
        icon:    "order",
        color:   "blue",
      });
    });

    // ── 2. New user registrations ─────────────────────────────────────────────
    const newUsers = await User.find({ createdAt: { $gte: since } })
      .sort({ createdAt: -1 }).limit(10).select("userId user_name phone createdAt");

    newUsers.forEach(u => {
      notifications.push({
        id:      `user-${u._id}`,
        type:    "user",
        title:   "New Customer Registered",
        message: `${u.user_name || "New user"} (${u.phone}) joined — ${u.userId}`,
        time:    u.createdAt,
        icon:    "user",
        color:   "green",
      });
    });

    // ── 3. New premium subscriptions ─────────────────────────────────────────
    const newSubs = await UserSub.find({ createdAt: { $gte: since } })
      .sort({ createdAt: -1 }).limit(10).select("subscriptionId userId plan_name plan_price createdAt");

    newSubs.forEach(s => {
      notifications.push({
        id:      `sub-${s._id}`,
        type:    "subscription",
        title:   "New Membership Subscription",
        message: `${s.userId} subscribed to ${s.plan_name} — ₹${s.plan_price}`,
        time:    s.createdAt,
        icon:    "crown",
        color:   "amber",
      });
    });

    // ── 4. Expiring subscriptions (next 7 days) ───────────────────────────────
    const soon = new Date();
    soon.setDate(soon.getDate() + 7);

    const expiring = await UserSub.find({
      status: "Active",
      expiry_date: { $gte: new Date(), $lte: soon },
    }).limit(10).select("subscriptionId userId plan_name expiry_date");

    expiring.forEach(s => {
      const daysLeft = Math.ceil((new Date(s.expiry_date) - new Date()) / 86400000);
      notifications.push({
        id:      `exp-${s._id}`,
        type:    "expiry",
        title:   "Membership Expiring Soon",
        message: `${s.userId} — ${s.plan_name} expires in ${daysLeft} day${daysLeft !== 1 ? "s" : ""}`,
        time:    new Date(),
        icon:    "warning",
        color:   "orange",
        urgent:  daysLeft <= 2,
      });
    });

    // ── 5. Cancelled / failed orders ─────────────────────────────────────────
    const cancelledOrders = await Order.find({
      createdAt: { $gte: since },
      status:    { $in: ["Cancelled", "Failed"] },
    }).sort({ createdAt: -1 }).limit(10).select("orderId status total_amount createdAt store_id");

    cancelledOrders.forEach(o => {
      notifications.push({
        id:      `cancel-${o._id}`,
        type:    "cancelled_order",
        title:   `Order ${o.status}`,
        message: `Order #${o.orderId} was ${o.status?.toLowerCase()} — ₹${o.total_amount?.toFixed(2) || "0"}`,
        time:    o.createdAt,
        icon:    "alert",
        color:   "red",
        urgent:  true,
      });
    });

    // ── Sort all by time desc ─────────────────────────────────────────────────
    notifications.sort((a, b) => new Date(b.time) - new Date(a.time));

    res.json({
      success: true,
      count:   notifications.length,
      unread:  notifications.length,    // Phase 2: track read status in DB
      data:    notifications,
    });
  } catch (e) {
    console.error("Notification error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
};
