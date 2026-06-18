const express   = require("express");
const router    = express.Router();
const DashCtrl  = require("./Dashboard_Controller");
const NotifCtrl = require("./Notification_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.get("/stats",         authMiddleware, DashCtrl.getStats);
router.get("/notifications", authMiddleware, NotifCtrl.getNotifications);

module.exports = router;
