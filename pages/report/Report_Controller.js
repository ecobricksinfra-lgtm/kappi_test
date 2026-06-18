const Order   = require("../order/Order_Schema");
const User    = require("../user/User_Schema");
const Wallets = require("../wallets/Wallets_Schema");
const Store   = require("../store/Store_Schema");
const Menu    = require("../menu/Menu_Schema");
const Offer   = require("../offer/Offer_Schema");
const ScratchCard = require("../scratch_card/ScratchCard_Schema");
const Transaction = require("../transaction/Transaction_Schema");

// ─── Shared helpers ────────────────────────────────────────────────────────────
const dateRange = (from, to) => {
  const f = from ? new Date(from) : new Date(Date.now() - 30 * 864e5);
  const t = to   ? new Date(to)   : new Date();
  t.setHours(23, 59, 59, 999);
  return { $gte: f, $lte: t };
};

const ok  = (res, data)  => res.json({ success: true,  data });
const err = (res, e, st=500) => res.status(st).json({ success: false, message: e.message });


// ═══════════════════════════════════════════════════════════════════════════════
// 1. REVENUE REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/revenue/trend?from=&to=&period=day|week|month&storeId=
exports.revenueTrend = async (req, res) => {
  try {
    const { from, to, period = "day", storeId } = req.query;
    const match = { payment_status: "SUCCESS", createdAt: dateRange(from, to) };
    if (storeId) match.storeId = storeId;

    const fmt = period === "month" ? "%Y-%m" : period === "week" ? "%Y-W%V" : "%Y-%m-%d";
    const data = await Order.aggregate([
      { $match: match },
      { $group: {
          _id: { $dateToString: { format: fmt, date: "$createdAt" } },
          revenue: { $sum: "$grand_total" },
          orders:  { $sum: 1 },
          discount: { $sum: "$discount" },
          avg_order_value: { $avg: "$grand_total" },
      }},
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", revenue: 1, orders: 1, discount: 1,
          avg_order_value: { $round: ["$avg_order_value", 2] } }}
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/revenue/by-store?from=&to=
exports.revenueByStore = async (req, res) => {
  try {
    const { from, to } = req.query;
    const match = { payment_status: "SUCCESS", createdAt: dateRange(from, to) };
    const [rows, stores] = await Promise.all([
      Order.aggregate([
        { $match: match },
        { $group: { _id: "$storeId", revenue: { $sum: "$grand_total" }, orders: { $sum: 1 },
            discount: { $sum: "$discount" }, avg: { $avg: "$grand_total" } }},
        { $sort: { revenue: -1 } }
      ]),
      Store.find({}, "storeId store_name")
    ]);
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s.store_name || s.storeId]));
    const data = rows.map(r => ({
      storeId: r._id, store_name: storeMap[r._id] || r._id,
      revenue: r.revenue, orders: r.orders, discount: r.discount,
      avg_order_value: Math.round(r.avg * 100) / 100
    }));
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/revenue/by-payment?from=&to=
exports.revenueByPayment = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Order.aggregate([
      { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
      { $group: { _id: "$payment_type", revenue: { $sum: "$grand_total" }, count: { $sum: 1 } }},
      { $project: { _id: 0, method: "$_id", revenue: 1, count: 1 } },
      { $sort: { revenue: -1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/revenue/by-order-type?from=&to=
exports.revenueByOrderType = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Order.aggregate([
      { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
      { $group: { _id: "$order_type", revenue: { $sum: "$grand_total" }, count: { $sum: 1 } }},
      { $project: { _id: 0, type: "$_id", revenue: 1, count: 1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/revenue/summary?from=&to=
exports.revenueSummary = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = dateRange(from, to);
    const [summary, prevSummary] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: range } },
        { $group: { _id: null, gross: { $sum: "$sub_total_amount" }, discount: { $sum: "$discount" },
            net: { $sum: "$grand_total" }, orders: { $sum: 1 }, avg: { $avg: "$grand_total" } }}
      ]),
      // Previous period (same duration)
      Order.aggregate([
        { $match: { payment_status: "SUCCESS",
            createdAt: { $gte: new Date(range.$gte - (range.$lte - range.$gte)), $lt: range.$gte } }},
        { $group: { _id: null, net: { $sum: "$grand_total" }, orders: { $sum: 1 } }}
      ])
    ]);
    const cur  = summary[0]  || { gross: 0, discount: 0, net: 0, orders: 0, avg: 0 };
    const prev = prevSummary[0] || { net: 0, orders: 0 };
    ok(res, {
      gross_revenue:     cur.gross,
      total_discount:    cur.discount,
      net_revenue:       cur.net,
      total_orders:      cur.orders,
      avg_order_value:   Math.round((cur.avg || 0) * 100) / 100,
      revenue_growth:    prev.net  ? Math.round(((cur.net   - prev.net)   / prev.net)   * 100) : 0,
      orders_growth:     prev.orders ? Math.round(((cur.orders - prev.orders) / prev.orders) * 100) : 0,
    });
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 2. ORDER REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/orders/trend?from=&to=&period=&storeId=
exports.orderTrend = async (req, res) => {
  try {
    const { from, to, period = "day", storeId } = req.query;
    const match = { createdAt: dateRange(from, to) };
    if (storeId) match.storeId = storeId;
    const fmt = period === "month" ? "%Y-%m" : "%Y-%m-%d";
    const data = await Order.aggregate([
      { $match: match },
      { $group: {
          _id: { $dateToString: { format: fmt, date: "$createdAt" } },
          total: { $sum: 1 },
          delivered:  { $sum: { $cond: [{ $eq: ["$order_status", "Delivered"]  }, 1, 0] }},
          cancelled:  { $sum: { $cond: [{ $eq: ["$order_status", "Cancelled"]  }, 1, 0] }},
          pending:    { $sum: { $cond: [{ $eq: ["$order_status", "Pending"]    }, 1, 0] }},
      }},
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", total: 1, delivered: 1, cancelled: 1, pending: 1 }}
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/orders/by-status?from=&to=
exports.ordersByStatus = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Order.aggregate([
      { $match: { createdAt: dateRange(from, to) } },
      { $group: { _id: "$order_status", count: { $sum: 1 }, revenue: { $sum: "$grand_total" } }},
      { $project: { _id: 0, status: "$_id", count: 1, revenue: 1 } },
      { $sort: { count: -1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/orders/peak-hours?from=&to=
exports.peakHours = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Order.aggregate([
      { $match: { createdAt: dateRange(from, to) } },
      { $group: { _id: { $hour: "$createdAt" }, count: { $sum: 1 }, revenue: { $sum: "$grand_total" } }},
      { $sort: { _id: 1 } },
      { $project: { _id: 0, hour: "$_id", label: { $concat: [{ $toString: "$_id" }, ":00"] }, count: 1, revenue: 1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/orders/cancellations?from=&to=
exports.cancellations = async (req, res) => {
  try {
    const { from, to } = req.query;
    const match = { order_status: "Cancelled", createdAt: dateRange(from, to) };
    const [byStore, total, stores] = await Promise.all([
      Order.aggregate([
        { $match: match },
        { $group: { _id: "$storeId", cancelled: { $sum: 1 }, revenue_lost: { $sum: "$grand_total" } }},
        { $sort: { cancelled: -1 } }
      ]),
      Order.countDocuments({ createdAt: dateRange(from, to) }),
      Store.find({}, "storeId store_name")
    ]);
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s.store_name || s.storeId]));
    const totalCancelled = byStore.reduce((s, r) => s + r.cancelled, 0);
    ok(res, {
      total_orders: total, total_cancelled: totalCancelled,
      cancellation_rate: total ? Math.round((totalCancelled / total) * 100 * 10) / 10 : 0,
      by_store: byStore.map(r => ({
        storeId: r._id, store_name: storeMap[r._id] || r._id,
        cancelled: r.cancelled, revenue_lost: r.revenue_lost,
        rate: total ? Math.round((r.cancelled / total) * 100 * 10) / 10 : 0
      }))
    });
  } catch (e) { err(res, e); }
};

// GET /report/orders/by-store?from=&to=
exports.ordersByStore = async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows, stores] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: dateRange(from, to) } },
        { $group: { _id: "$storeId", total: { $sum: 1 }, delivered: { $sum: { $cond: [{ $eq: ["$order_status","Delivered"] },1,0] }},
            cancelled: { $sum: { $cond: [{ $eq: ["$order_status","Cancelled"] },1,0] }},
            revenue: { $sum: "$grand_total" } }},
        { $sort: { total: -1 } }
      ]),
      Store.find({}, "storeId store_name")
    ]);
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s.store_name || s.storeId]));
    ok(res, rows.map(r => ({
      storeId: r._id, store_name: storeMap[r._id] || r._id,
      total: r.total, delivered: r.delivered, cancelled: r.cancelled, revenue: r.revenue
    })));
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 3. PRODUCT / MENU REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/products/top?from=&to=&limit=10
exports.topProducts = async (req, res) => {
  try {
    const { from, to, limit = 10 } = req.query;
    const data = await Order.aggregate([
      { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
      { $unwind: "$order_details" },
      { $group: { _id: "$order_details.product_name",
          productId: { $first: "$order_details.productId" },
          units_sold: { $sum: "$order_details.count" },
          revenue:    { $sum: "$order_details.total" },
          orders:     { $sum: 1 } }},
      { $sort: { units_sold: -1 } },
      { $limit: Number(limit) },
      { $project: { _id: 0, product_name: "$_id", productId: 1, units_sold: 1, revenue: 1, orders: 1,
          avg_price: { $round: [{ $divide: ["$revenue", "$units_sold"] }, 2] } }}
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/products/least?from=&to=&limit=10
exports.leastProducts = async (req, res) => {
  try {
    const { from, to, limit = 10 } = req.query;
    const [ordered, allProducts] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
        { $unwind: "$order_details" },
        { $group: { _id: "$order_details.productId", units_sold: { $sum: "$order_details.count" }, revenue: { $sum: "$order_details.total" } }}
      ]),
      Menu.find({ status: "Available" }, "productId product_name category price")
    ]);
    const orderedMap = Object.fromEntries(ordered.map(o => [o._id, o]));
    const data = allProducts.map(p => ({
      productId: p.productId, product_name: p.product_name,
      category: p.category, price: p.price,
      units_sold: orderedMap[p.productId]?.units_sold || 0,
      revenue: orderedMap[p.productId]?.revenue || 0
    })).sort((a, b) => a.units_sold - b.units_sold).slice(0, Number(limit));
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/products/by-category?from=&to=
exports.productsByCategory = async (req, res) => {
  try {
    const { from, to } = req.query;
    const [orderRows, menuItems] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
        { $unwind: "$order_details" },
        { $group: { _id: "$order_details.productId", units_sold: { $sum: "$order_details.count" }, revenue: { $sum: "$order_details.total" } }}
      ]),
      Menu.find({}, "productId category")
    ]);
    const catMap = Object.fromEntries(menuItems.map(m => [m.productId, m.category]));
    const grouped = {};
    orderRows.forEach(o => {
      const cat = catMap[o._id] || "Other";
      if (!grouped[cat]) grouped[cat] = { category: cat, units_sold: 0, revenue: 0 };
      grouped[cat].units_sold += o.units_sold;
      grouped[cat].revenue    += o.revenue;
    });
    ok(res, Object.values(grouped).sort((a,b) => b.revenue - a.revenue));
  } catch (e) { err(res, e); }
};

// GET /report/products/by-store?from=&to=
exports.productsByStore = async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows, stores] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
        { $unwind: "$order_details" },
        { $group: { _id: { product: "$order_details.product_name", store: "$storeId" },
            units_sold: { $sum: "$order_details.count" }, revenue: { $sum: "$order_details.total" } }},
        { $sort: { units_sold: -1 } },
        { $limit: 50 }
      ]),
      Store.find({}, "storeId store_name")
    ]);
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s.store_name || s.storeId]));
    ok(res, rows.map(r => ({
      product_name: r._id.product, storeId: r._id.store,
      store_name: storeMap[r._id.store] || r._id.store,
      units_sold: r.units_sold, revenue: r.revenue
    })));
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 4. CUSTOMER REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/customers/registrations?from=&to=&period=day|month
exports.customerRegistrations = async (req, res) => {
  try {
    const { from, to, period = "day" } = req.query;
    const fmt = period === "month" ? "%Y-%m" : "%Y-%m-%d";
    const data = await User.aggregate([
      { $match: { createdAt: dateRange(from, to) } },
      { $group: { _id: { $dateToString: { format: fmt, date: "$createdAt" } }, count: { $sum: 1 } }},
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", count: 1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/customers/top-spenders?from=&to=&limit=20
exports.topSpenders = async (req, res) => {
  try {
    const { from, to, limit = 20 } = req.query;
    const [rows, users] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
        { $group: { _id: "$userId", total_spend: { $sum: "$grand_total" }, orders: { $sum: 1 },
            avg_order: { $avg: "$grand_total" }, last_order: { $max: "$createdAt" } }},
        { $sort: { total_spend: -1 } },
        { $limit: Number(limit) }
      ]),
      User.find({}, "userId user_name phone email membership_type")
    ]);
    const userMap = Object.fromEntries(users.map(u => [u.userId, u]));
    ok(res, rows.map(r => {
      const u = userMap[r._id] || {};
      return { userId: r._id, name: u.user_name || "—", phone: u.phone || "—",
        email: u.email || "—", membership: u.membership_type || "Standard",
        total_spend: r.total_spend, orders: r.orders,
        avg_order: Math.round(r.avg_order * 100) / 100, last_order: r.last_order };
    }));
  } catch (e) { err(res, e); }
};

// GET /report/customers/by-membership
exports.customersByMembership = async (req, res) => {
  try {
    const data = await User.aggregate([
      { $group: { _id: { $ifNull: ["$membership_type", "Standard"] }, count: { $sum: 1 } }},
      { $project: { _id: 0, membership: "$_id", count: 1 } },
      { $sort: { count: -1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/customers/inactive?days=30&limit=50
exports.inactiveCustomers = async (req, res) => {
  try {
    const { days = 30, limit = 50 } = req.query;
    const cutoff = new Date(Date.now() - Number(days) * 864e5);
    const activeUserIds = await Order.distinct("userId", { createdAt: { $gte: cutoff } });
    const data = await User.find({
      userId: { $nin: activeUserIds }, status: "Active"
    }, "userId user_name phone email membership_type wallet_balance createdAt")
    .sort({ createdAt: -1 }).limit(Number(limit));
    ok(res, data.map(u => ({
      userId: u.userId, name: u.user_name || "—", phone: u.phone,
      email: u.email || "—", membership: u.membership_type, wallet_balance: u.wallet_balance,
      joined: u.createdAt
    })));
  } catch (e) { err(res, e); }
};

// GET /report/customers/new-vs-returning?from=&to=
exports.newVsReturning = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = dateRange(from, to);
    // Users who placed their first-ever order in this period
    const allUsers = await Order.aggregate([
      { $group: { _id: "$userId", firstOrder: { $min: "$createdAt" } } }
    ]);
    const newInPeriod = allUsers.filter(u => u.firstOrder >= range.$gte && u.firstOrder <= range.$lte).length;
    const ordersInPeriod = await Order.aggregate([
      { $match: { createdAt: range } },
      { $group: { _id: "$userId" } },
      { $count: "unique_customers" }
    ]);
    const unique = ordersInPeriod[0]?.unique_customers || 0;
    ok(res, { new_customers: newInPeriod, returning_customers: Math.max(0, unique - newInPeriod), total_active: unique });
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 5. WALLET & PAYMENT REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/wallet/trend?from=&to=&period=day|month
exports.walletTrend = async (req, res) => {
  try {
    const { from, to, period = "day" } = req.query;
    const fmt = period === "month" ? "%Y-%m" : "%Y-%m-%d";
    const data = await Wallets.aggregate([
      { $match: { createdAt: dateRange(from, to) } },
      { $group: {
          _id: { date: { $dateToString: { format: fmt, date: "$createdAt" } }, type: "$transactionType" },
          amount: { $sum: "$amount" }, count: { $sum: 1 }
      }},
      { $sort: { "_id.date": 1 } },
      { $project: { _id: 0, date: "$_id.date", type: "$_id.type", amount: 1, count: 1 } }
    ]);
    // Pivot: merge credits and debits into same date row
    const pivot = {};
    data.forEach(d => {
      if (!pivot[d.date]) pivot[d.date] = { date: d.date, credit: 0, debit: 0, credit_count: 0, debit_count: 0 };
      if (d.type === "credit") { pivot[d.date].credit = d.amount; pivot[d.date].credit_count = d.count; }
      else                     { pivot[d.date].debit  = d.amount; pivot[d.date].debit_count  = d.count; }
    });
    ok(res, Object.values(pivot).sort((a,b) => a.date.localeCompare(b.date)));
  } catch (e) { err(res, e); }
};

// GET /report/wallet/payment-methods?from=&to=
exports.walletPaymentMethods = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Wallets.aggregate([
      { $match: { createdAt: dateRange(from, to) } },
      { $group: { _id: "$paymentType", amount: { $sum: "$amount" }, count: { $sum: 1 } }},
      { $project: { _id: 0, method: "$_id", amount: 1, count: 1 } },
      { $sort: { count: -1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/wallet/admin-activity?from=&to=
exports.walletAdminActivity = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Wallets.find({
      transactionId: /^ADM-/, createdAt: dateRange(from, to)
    }).sort({ createdAt: -1 }).limit(100);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/wallet/balance-distribution
exports.walletBalanceDistribution = async (req, res) => {
  try {
    const users = await User.find({}, "wallet_balance");
    const brackets = [
      { label: "₹0",        min: 0,    max: 1     },
      { label: "₹1–100",   min: 1,    max: 100   },
      { label: "₹101–500", min: 101,  max: 500   },
      { label: "₹501–1K",  min: 501,  max: 1000  },
      { label: "₹1K–5K",   min: 1001, max: 5000  },
      { label: "₹5K+",     min: 5001, max: Infinity },
    ];
    const data = brackets.map(b => ({
      ...b, max: b.max === Infinity ? "∞" : b.max,
      count: users.filter(u => u.wallet_balance >= b.min && u.wallet_balance <= b.max).length
    }));
    ok(res, data);
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 6. OFFER & SCRATCH CARD REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/offers/usage?from=&to=
exports.offerUsage = async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows, offers] = await Promise.all([
      Order.aggregate([
        { $match: { offer_code: { $ne: null }, createdAt: dateRange(from, to) } },
        { $group: { _id: "$offer_code", used: { $sum: 1 }, discount_given: { $sum: "$discount" },
            revenue: { $sum: "$grand_total" } }},
        { $sort: { used: -1 } }
      ]),
      Offer.find({}, "offerId title discount offer_type")
    ]);
    const offerMap = Object.fromEntries(offers.map(o => [o.offerId, o]));
    ok(res, rows.map(r => {
      const o = offerMap[r._id] || {};
      return { offer_code: r._id, title: o.title || r._id, type: o.offer_type || "—",
        used: r.used, discount_given: r.discount_given, revenue: r.revenue };
    }));
  } catch (e) { err(res, e); }
};

// GET /report/offers/discount-roi?from=&to=
exports.discountROI = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Order.aggregate([
      { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
      { $group: { _id: null, gross: { $sum: "$sub_total_amount" }, discount: { $sum: "$discount" },
          net: { $sum: "$grand_total" }, with_offer: { $sum: { $cond: [{ $ne: ["$offer_code", null] }, 1, 0] }},
          without_offer: { $sum: { $cond: [{ $eq: ["$offer_code", null] }, 1, 0] }} }}
    ]);
    const d = data[0] || {};
    ok(res, {
      gross_revenue: d.gross || 0, total_discount: d.discount || 0, net_revenue: d.net || 0,
      discount_pct: d.gross ? Math.round((d.discount / d.gross) * 100 * 10) / 10 : 0,
      orders_with_offer: d.with_offer || 0, orders_without_offer: d.without_offer || 0
    });
  } catch (e) { err(res, e); }
};

// GET /report/offers/scratch-cards
exports.scratchCardReport = async (req, res) => {
  try {
    const data = await ScratchCard.find().sort({ createdAt: -1 });
    ok(res, data.map(c => ({
      cardId: c.cardId, brand_name: c.brand_name, offer_title: c.offer_title,
      offer_type: c.offer_type, offer_value: c.offer_value, status: c.status,
      cards_issued: c.cards_issued, total_cards: c.total_cards || "Unlimited",
      valid_from: c.valid_from, valid_until: c.valid_until
    })));
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 7. MEMBERSHIP REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/membership/revenue?from=&to=
exports.membershipRevenue = async (req, res) => {
  try {
    const { from, to, period = "month" } = req.query;
    const fmt = period === "day" ? "%Y-%m-%d" : "%Y-%m";
    const data = await Transaction.aggregate([
      { $match: { payment_status: "SUCCESS", createdAt: dateRange(from, to) } },
      { $group: { _id: { $dateToString: { format: fmt, date: "$createdAt" } },
          revenue: { $sum: "$amount" }, count: { $sum: 1 } }},
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: "$_id", revenue: 1, count: 1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/membership/by-plan
exports.membershipByPlan = async (req, res) => {
  try {
    const data = await Transaction.aggregate([
      { $match: { payment_status: "SUCCESS" } },
      { $lookup: { from: "membershipplans", localField: "membership_plan_id",
          foreignField: "_id", as: "plan" }},
      { $unwind: { path: "$plan", preserveNullAndEmptyArrays: true } },
      { $group: { _id: "$plan.plan_name", count: { $sum: 1 }, revenue: { $sum: "$amount" } }},
      { $project: { _id: 0, plan: { $ifNull: ["$_id", "Unknown"] }, count: 1, revenue: 1 } },
      { $sort: { revenue: -1 } }
    ]);
    ok(res, data);
  } catch (e) { err(res, e); }
};

// GET /report/membership/transactions?from=&to=
exports.membershipTransactions = async (req, res) => {
  try {
    const { from, to } = req.query;
    const data = await Transaction.find({ createdAt: dateRange(from, to) })
      .populate("membership_plan_id", "plan_name price")
      .sort({ createdAt: -1 }).limit(100);
    ok(res, data.map(t => ({
      transaction_id: t.transaction_id, user_id: t.user_id,
      plan: t.membership_plan_id?.plan_name || "—", amount: t.amount,
      payment_type: t.payment_type, status: t.payment_status, date: t.createdAt
    })));
  } catch (e) { err(res, e); }
};


// ═══════════════════════════════════════════════════════════════════════════════
// 8. STORE PERFORMANCE REPORTS
// ═══════════════════════════════════════════════════════════════════════════════

// GET /report/stores/scorecard?from=&to=
exports.storeScorecard = async (req, res) => {
  try {
    const { from, to } = req.query;
    const [rows, stores] = await Promise.all([
      Order.aggregate([
        { $match: { createdAt: dateRange(from, to) } },
        { $group: {
            _id: "$storeId",
            total_orders:  { $sum: 1 },
            delivered:     { $sum: { $cond: [{ $eq: ["$order_status","Delivered"] },1,0] }},
            cancelled:     { $sum: { $cond: [{ $eq: ["$order_status","Cancelled"] },1,0] }},
            revenue:       { $sum: { $cond: [{ $eq: ["$payment_status","SUCCESS"] },"$grand_total",0] }},
            discount:      { $sum: "$discount" },
            avg_order_val: { $avg: { $cond: [{ $eq: ["$payment_status","SUCCESS"] },"$grand_total",null] }},
            unique_customers: { $addToSet: "$userId" }
        }}
      ]),
      Store.find({}, "storeId store_name status city")
    ]);
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s]));
    ok(res, rows.map(r => {
      const s = storeMap[r._id] || {};
      return {
        storeId: r._id, store_name: s.store_name || r._id, city: s.city || "—", store_status: s.status || "—",
        total_orders: r.total_orders, delivered: r.delivered, cancelled: r.cancelled,
        cancellation_rate: r.total_orders ? Math.round((r.cancelled / r.total_orders) * 100 * 10) / 10 : 0,
        revenue: r.revenue, discount_given: r.discount,
        avg_order_value: Math.round((r.avg_order_val || 0) * 100) / 100,
        unique_customers: r.unique_customers.length
      };
    }).sort((a,b) => b.revenue - a.revenue));
  } catch (e) { err(res, e); }
};

// GET /report/stores/growth?from=&to=
exports.storeGrowth = async (req, res) => {
  try {
    const { from, to } = req.query;
    const range = dateRange(from, to);
    const daysDiff = Math.ceil((range.$lte - range.$gte) / 864e5);
    const prevRange = { $gte: new Date(range.$gte - daysDiff * 864e5), $lte: range.$gte };

    const [current, previous, stores] = await Promise.all([
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: range } },
        { $group: { _id: "$storeId", revenue: { $sum: "$grand_total" }, orders: { $sum: 1 } }}
      ]),
      Order.aggregate([
        { $match: { payment_status: "SUCCESS", createdAt: prevRange } },
        { $group: { _id: "$storeId", revenue: { $sum: "$grand_total" }, orders: { $sum: 1 } }}
      ]),
      Store.find({}, "storeId store_name city")
    ]);
    const prevMap  = Object.fromEntries(previous.map(r => [r._id, r]));
    const storeMap = Object.fromEntries(stores.map(s => [s.storeId, s]));
    ok(res, current.map(r => {
      const prev = prevMap[r._id] || { revenue: 0, orders: 0 };
      const s    = storeMap[r._id] || {};
      return {
        storeId: r._id, store_name: s.store_name || r._id, city: s.city || "—",
        revenue: r.revenue, prev_revenue: prev.revenue,
        revenue_growth: prev.revenue ? Math.round(((r.revenue - prev.revenue) / prev.revenue) * 100 * 10) / 10 : 100,
        orders: r.orders, prev_orders: prev.orders,
        orders_growth: prev.orders ? Math.round(((r.orders - prev.orders) / prev.orders) * 100 * 10) / 10 : 100
      };
    }).sort((a,b) => b.revenue_growth - a.revenue_growth));
  } catch (e) { err(res, e); }
};
