const Order = require("../order/Order_Schema");
const User  = require("../user/User_Schema");
const Store = require("../store/Store_Schema");

// ─── Helper: start of today (midnight) ────────────────────────────────────────
const todayStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// ─── Helper: date N days ago ──────────────────────────────────────────────────
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
};

// ─── GET /dashboard/stats ─────────────────────────────────────────────────────
exports.getStats = async (req, res) => {
  try {
    const today = todayStart();

    // Run all queries in parallel for speed
    const [
      todayOrders,
      allActiveOrders,
      totalUsers,
      newUsersToday,
      stores,
      last7DaysOrders,
      recentOrders,
    ] = await Promise.all([
      // Today's orders
      Order.find({ createdAt: { $gte: today } }),

      // Live orders (for kitchen status cards)
      Order.find({ order_status: { $in: ["Confirmed", "Preparing", "Ready"] } }),

      // Total users
      User.countDocuments({ status: "Active" }),

      // New users today
      User.countDocuments({ createdAt: { $gte: today } }),

      // All stores
      Store.find({ status: "Active" }).select("storeId store_name"),

      // Last 7 days orders (for revenue trend chart)
      Order.find({
        createdAt:    { $gte: daysAgo(6) },
        order_status: "Delivered",
      }),

      // Recent 10 orders
      Order.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .select("orderId userId storeId order_status grand_total payment_type createdAt order_type"),
    ]);

    // ── KPI cards ──────────────────────────────────────────────────────────────
    const todayRevenue = todayOrders
      .filter((o) => o.order_status === "Delivered")
      .reduce((sum, o) => sum + (o.grand_total || 0), 0);

    const todayOrderCount = todayOrders.length;

    // ── Live kitchen status ────────────────────────────────────────────────────
    const liveStatus = {
      Confirmed: allActiveOrders.filter((o) => o.order_status === "Confirmed").length,
      Preparing: allActiveOrders.filter((o) => o.order_status === "Preparing").length,
      Ready:     allActiveOrders.filter((o) => o.order_status === "Ready").length,
    };

    // ── Revenue last 7 days (one entry per day) ────────────────────────────────
    const revenueByDay = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = daysAgo(i);
      const dayEnd   = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      const dayRevenue = last7DaysOrders
        .filter((o) => o.createdAt >= dayStart && o.createdAt < dayEnd)
        .reduce((sum, o) => sum + (o.grand_total || 0), 0);

      const label = dayStart.toLocaleDateString("en-IN", {
        weekday: "short",
        day:     "numeric",
      });

      revenueByDay.push({ day: label, revenue: dayRevenue });
    }

    // ── Top 5 products ─────────────────────────────────────────────────────────
    const productMap = {};
    last7DaysOrders.forEach((order) => {
      (order.order_details || []).forEach((item) => {
        if (!productMap[item.product_name]) {
          productMap[item.product_name] = { name: item.product_name, count: 0, revenue: 0 };
        }
        productMap[item.product_name].count   += item.count;
        productMap[item.product_name].revenue += item.total;
      });
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // ── Orders by store ────────────────────────────────────────────────────────
    const storeMap = {};
    stores.forEach((s) => {
      storeMap[s.storeId] = { storeId: s.storeId, name: s.store_name || s.storeId, orders: 0, revenue: 0 };
    });

    todayOrders.forEach((o) => {
      if (storeMap[o.storeId]) {
        storeMap[o.storeId].orders++;
        if (o.order_status === "Delivered") {
          storeMap[o.storeId].revenue += o.grand_total || 0;
        }
      }
    });

    const storePerformance = Object.values(storeMap).sort((a, b) => b.orders - a.orders);

    // ── Response ───────────────────────────────────────────────────────────────
    return res.status(200).json({
      success: true,
      data: {
        kpi: {
          today_revenue:    todayRevenue,
          today_orders:     todayOrderCount,
          total_users:      totalUsers,
          new_users_today:  newUsersToday,
          active_stores:    stores.length,
          live_orders:      allActiveOrders.length,
        },
        live_status:      liveStatus,
        revenue_trend:    revenueByDay,
        top_products:     topProducts,
        store_performance: storePerformance,
        recent_orders:    recentOrders,
      },
    });
  } catch (err) {
    console.error("Dashboard stats error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
