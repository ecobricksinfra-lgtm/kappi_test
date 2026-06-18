const MembershipPlan    = require("./Membership_Schema");
const UserSubscription  = require("./UserSubscription_Schema");
const User              = require("../user/User_Schema");

// ─── Plan helpers ─────────────────────────────────────────────────────────────
const nextPlanId = async () => {
  const last = await MembershipPlan.findOne().sort({ createdAt: -1 });
  if (!last?.planId) return "PLN-001";
  const n = parseInt(last.planId.split("-")[1], 10);
  return `PLN-${String(n + 1).padStart(3, "0")}`;
};

// ─── Plan CRUD ────────────────────────────────────────────────────────────────
exports.createPlan = async (data) => {
  const planId = await nextPlanId();
  return await MembershipPlan.create({ ...data, planId });
};

exports.getAllPlans = async () =>
  MembershipPlan.find().sort({ createdAt: -1 });

exports.getPlanById = async (id) => {
  // support both MongoDB _id and planId
  const plan = await MembershipPlan.findOne({
    $or: [{ _id: id.match(/^[a-f\d]{24}$/i) ? id : null }, { planId: id }],
  });
  if (!plan) throw new Error("Membership plan not found");
  return plan;
};

exports.updatePlan = async (id, data) => {
  const plan = await MembershipPlan.findOneAndUpdate(
    { $or: [{ planId: id }, { _id: id.match(/^[a-f\d]{24}$/i) ? id : undefined }] },
    { $set: data },
    { new: true, runValidators: true }
  );
  if (!plan) throw new Error("Membership plan not found");
  return plan;
};

exports.deletePlan = async (id) => {
  const plan = await MembershipPlan.findOneAndDelete({
    $or: [{ planId: id }, { _id: id.match(/^[a-f\d]{24}$/i) ? id : undefined }],
  });
  if (!plan) throw new Error("Membership plan not found");
};

exports.togglePlanStatus = async (id) => {
  const plan = await MembershipPlan.findOne({
    $or: [{ planId: id }, { _id: id.match(/^[a-f\d]{24}$/i) ? id : undefined }],
  });
  if (!plan) throw new Error("Membership plan not found");
  plan.status = plan.status === "Active" ? "Inactive" : "Active";
  return await plan.save();
};

// ─── Subscription CRUD ────────────────────────────────────────────────────────
const nextSubId = async () => {
  const last = await UserSubscription.findOne().sort({ createdAt: -1 });
  if (!last?.subscriptionId) return "SUB-001";
  const n = parseInt(last.subscriptionId.split("-")[1], 10);
  return `SUB-${String(n + 1).padStart(3, "0")}`;
};

exports.subscribePlan = async ({ userId, planId, payment_method, payment_ref, subscribed_by }) => {
  const plan = await MembershipPlan.findOne({ planId });
  if (!plan) throw new Error("Plan not found");
  if (plan.status !== "Active") throw new Error("Plan is not active");

  const user = await User.findOne({ userId });
  if (!user) throw new Error("User not found");

  const start_date  = new Date();
  const expiry_date = new Date();
  expiry_date.setDate(expiry_date.getDate() + plan.validity_days);

  const subscriptionId = await nextSubId();

  // Cancel any existing active subscription for this user
  await UserSubscription.updateMany(
    { userId, status: "Active" },
    { $set: { status: "Cancelled" } }
  );

  const sub = await UserSubscription.create({
    subscriptionId, userId,
    planId:        plan.planId,
    plan_name:     plan.plan_name,
    plan_price:    plan.price,
    royalty_points_per_order: plan.royalty_points_per_order,
    start_date, expiry_date,
    status: "Active",
    payment_method: payment_method || "Manual",
    payment_ref:    payment_ref    || null,
    subscribed_by:  subscribed_by  || "Admin",
  });

  // Update user
  await User.findOneAndUpdate({ userId }, {
    membership_type:   plan.plan_name,
    membership_planId: plan.planId,
    membership_expiry: expiry_date,
  });

  return sub;
};

exports.cancelSubscription = async (subscriptionId) => {
  const sub = await UserSubscription.findOneAndUpdate(
    { subscriptionId },
    { $set: { status: "Cancelled" } },
    { new: true }
  );
  if (!sub) throw new Error("Subscription not found");

  // Revert user membership to Standard
  await User.findOneAndUpdate({ userId: sub.userId }, {
    membership_type:   "Standard",
    membership_planId: null,
    membership_expiry: null,
  });
  return sub;
};

exports.getAllSubscriptions = async (filters = {}) => {
  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.planId) query.planId = filters.planId;

  const subs = await UserSubscription.find(query).sort({ createdAt: -1 });

  // Enrich with user details
  const enriched = await Promise.all(subs.map(async (sub) => {
    const user = await User.findOne({ userId: sub.userId }).select("user_name phone email");
    return { ...sub.toObject(), user: user || null };
  }));
  return enriched;
};

exports.getSubscriptionsByUser = async (userId) =>
  UserSubscription.find({ userId }).sort({ createdAt: -1 });

// Auto-expire subscriptions whose expiry_date has passed
exports.expireOldSubscriptions = async () => {
  const result = await UserSubscription.updateMany(
    { status: "Active", expiry_date: { $lt: new Date() } },
    { $set: { status: "Expired" } }
  );

  if (result.modifiedCount > 0) {
    // Revert expired users back to Standard
    const expired = await UserSubscription.find({ status: "Expired" });
    for (const sub of expired) {
      const user = await User.findOne({ userId: sub.userId });
      if (user?.membership_planId === sub.planId) {
        await User.findOneAndUpdate({ userId: sub.userId }, {
          membership_type: "Standard", membership_planId: null, membership_expiry: null,
        });
      }
    }
  }
  return result.modifiedCount;
};
