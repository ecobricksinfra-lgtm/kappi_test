const express = require("express");
const router  = express.Router();
const C       = require("./Report_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.use(authMiddleware);   // all report endpoints require auth

// Revenue
router.get("/revenue/trend",         C.revenueTrend);
router.get("/revenue/by-store",      C.revenueByStore);
router.get("/revenue/by-payment",    C.revenueByPayment);
router.get("/revenue/by-order-type", C.revenueByOrderType);
router.get("/revenue/summary",       C.revenueSummary);

// Orders
router.get("/orders/trend",        C.orderTrend);
router.get("/orders/by-status",    C.ordersByStatus);
router.get("/orders/peak-hours",   C.peakHours);
router.get("/orders/cancellations",C.cancellations);
router.get("/orders/by-store",     C.ordersByStore);

// Products
router.get("/products/top",         C.topProducts);
router.get("/products/least",       C.leastProducts);
router.get("/products/by-category", C.productsByCategory);
router.get("/products/by-store",    C.productsByStore);

// Customers
router.get("/customers/registrations",  C.customerRegistrations);
router.get("/customers/top-spenders",   C.topSpenders);
router.get("/customers/by-membership",  C.customersByMembership);
router.get("/customers/inactive",       C.inactiveCustomers);
router.get("/customers/new-vs-returning", C.newVsReturning);

// Wallet
router.get("/wallet/trend",                C.walletTrend);
router.get("/wallet/payment-methods",      C.walletPaymentMethods);
router.get("/wallet/admin-activity",       C.walletAdminActivity);
router.get("/wallet/balance-distribution", C.walletBalanceDistribution);

// Offers
router.get("/offers/usage",       C.offerUsage);
router.get("/offers/discount-roi",C.discountROI);
router.get("/offers/scratch-cards",C.scratchCardReport);

// Membership
router.get("/membership/revenue",      C.membershipRevenue);
router.get("/membership/by-plan",      C.membershipByPlan);
router.get("/membership/transactions", C.membershipTransactions);

// Stores
router.get("/stores/scorecard", C.storeScorecard);
router.get("/stores/growth",    C.storeGrowth);

module.exports = router;
