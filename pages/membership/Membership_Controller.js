const Service = require("./Membership_Service");
const fs      = require("fs");
const path    = require("path");

const ok  = (res, data, st = 200) => res.status(st).json({ success: true,  data });
const err = (res, e,   st = 400) => res.status(st).json({ success: false, message: e.message });

// ─── Plans ────────────────────────────────────────────────────────────────────
exports.createPlan = async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.plan_benefits && typeof data.plan_benefits === "string")
      data.plan_benefits = JSON.parse(data.plan_benefits);
    if (data.price)         data.price         = Number(String(data.price).replace(/,/g, ""));
    if (data.validity_days) data.validity_days = Number(data.validity_days);
    if (data.royalty_points_per_order) data.royalty_points_per_order = Number(data.royalty_points_per_order);
    if (req.file) data.plan_img = req.file.filename;

    const plan = await Service.createPlan(data);
    ok(res, plan, 201);
  } catch (e) { err(res, e); }
};

exports.getAllPlans = async (req, res) => {
  try { ok(res, await Service.getAllPlans()); }
  catch (e) { err(res, e, 500); }
};

exports.getPlanById = async (req, res) => {
  try { ok(res, await Service.getPlanById(req.params.id)); }
  catch (e) { err(res, e, 404); }
};

exports.updatePlan = async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.plan_benefits && typeof data.plan_benefits === "string")
      data.plan_benefits = JSON.parse(data.plan_benefits);
    if (data.price)         data.price         = Number(String(data.price).replace(/,/g, ""));
    if (data.validity_days) data.validity_days = Number(data.validity_days);
    if (data.royalty_points_per_order) data.royalty_points_per_order = Number(data.royalty_points_per_order);

    if (req.file) {
      // Delete old image
      try {
        const existing = await Service.getPlanById(req.params.id);
        if (existing.plan_img) {
          const old = path.join(__dirname, "../../uploads/membership", existing.plan_img);
          if (fs.existsSync(old)) fs.unlinkSync(old);
        }
      } catch (_) {}
      data.plan_img = req.file.filename;
    }
    ok(res, await Service.updatePlan(req.params.id, data));
  } catch (e) { err(res, e); }
};

exports.deletePlan = async (req, res) => {
  try {
    await Service.deletePlan(req.params.id);
    ok(res, { message: "Plan deleted" });
  } catch (e) { err(res, e); }
};

exports.togglePlanStatus = async (req, res) => {
  try { ok(res, await Service.togglePlanStatus(req.params.id)); }
  catch (e) { err(res, e); }
};

// ─── Subscriptions ────────────────────────────────────────────────────────────
exports.subscribePlan = async (req, res) => {
  try {
    const sub = await Service.subscribePlan({
      ...req.body,
      subscribed_by: req.member?.role || "Admin",
    });
    ok(res, sub, 201);
  } catch (e) { err(res, e); }
};

exports.getAllSubscriptions = async (req, res) => {
  try { ok(res, await Service.getAllSubscriptions(req.query)); }
  catch (e) { err(res, e, 500); }
};

exports.cancelSubscription = async (req, res) => {
  try { ok(res, await Service.cancelSubscription(req.params.subscriptionId)); }
  catch (e) { err(res, e); }
};

exports.getUserSubscriptions = async (req, res) => {
  try { ok(res, await Service.getSubscriptionsByUser(req.params.userId)); }
  catch (e) { err(res, e, 500); }
};

exports.expireOldSubscriptions = async (req, res) => {
  try {
    const count = await Service.expireOldSubscriptions();
    ok(res, { expired: count });
  } catch (e) { err(res, e, 500); }
};
