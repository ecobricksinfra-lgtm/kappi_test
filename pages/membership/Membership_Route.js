const express  = require("express");
const router   = express.Router();
const C        = require("./Membership_Controller");
const { authMiddleware } = require("../../middleware/Auth");
const uploadMembership   = require("../../middleware/Upload.js")("membership");

// ── Plan routes — READ is PUBLIC (customers browse plans without login) ───────
router.post(  "/plan/create",             authMiddleware, uploadMembership.single("plan_img"), C.createPlan);
router.get(   "/plan/all",                C.getAllPlans);          // ← public, no auth needed
router.get(   "/plan/:id",                C.getPlanById);          // ← public
router.put(   "/plan/:id",                authMiddleware, uploadMembership.single("plan_img"), C.updatePlan);
router.put(   "/plan/:id/toggle",         authMiddleware, C.togglePlanStatus);
router.delete("/plan/:id",                authMiddleware, C.deletePlan);

// ── Subscription routes — require JWT (user must be logged in to subscribe) ───
router.post(  "/subscribe",               authMiddleware, C.subscribePlan);
router.get(   "/subscribers",             authMiddleware, C.getAllSubscriptions);
router.get(   "/subscribers/:userId",     authMiddleware, C.getUserSubscriptions);
router.put(   "/cancel/:subscriptionId",  authMiddleware, C.cancelSubscription);
router.post(  "/expire-check",            authMiddleware, C.expireOldSubscriptions);

// ── Backward compat — also public for Flutter app ─────────────────────────────
router.get("/getallmembership",   C.getAllPlans);   // ← public
router.get("/getmembership/:id",  C.getPlanById);  // ← public

module.exports = router;
