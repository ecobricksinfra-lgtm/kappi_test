const express    = require("express");
const router     = express.Router();
const Ctrl       = require("./Wallets_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.post(  "/createwallets",              Ctrl.createWalletTransaction);  // Razorpay (no auth — called from SDK)
router.post(  "/manage",        authMiddleware, Ctrl.adminManageMoney);
router.get(   "/getwallets",    authMiddleware, Ctrl.getAllWalltes);
router.get(   "/getwalletbyuser/:userId", authMiddleware, Ctrl.getWalletByUserId);
router.put(   "/updatewallet/:userId",    authMiddleware, Ctrl.updateWalletByUserId);
router.delete("/deletewallet/:userId",    authMiddleware, Ctrl.deleteWalletByUserId);

module.exports = router;
