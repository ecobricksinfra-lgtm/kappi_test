const WalletsService = require("./Wallets_Service");
const User           = require("../user/User_Schema");
const { v4: uuidv4 } = require("uuid");

// POST /wallets/createwallets  (Razorpay flow)
exports.createWalletTransaction = async (req, res) => {
  try {
    const transaction = await WalletsService.createWallet(req.body);
    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// POST /wallets/manage  ← admin credit / debit
exports.adminManageMoney = async (req, res) => {
  try {
    const { userId, transactionType, amount, paymentType, description } = req.body;

    if (!userId || !transactionType || !amount || !paymentType) {
      return res.status(400).json({
        success: false,
        message: "userId, transactionType, amount and paymentType are required",
      });
    }

    const user = await User.findOne({ userId });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const transactionData = {
      userId,
      name:            user.user_name || user.phone,
      transactionType,
      amount:          Number(amount),
      paymentType,
      description:     description || (transactionType === "credit" ? "Admin top-up" : "Admin debit"),
      transactionId:   "ADM-" + uuidv4().replace(/-/g, "").substring(0, 12).toUpperCase(),
    };

    const transaction = await WalletsService.createWallet(transactionData);

    // Sync user wallet_balance field
    await User.findOneAndUpdate(
      { userId },
      { wallet_balance: transaction.currentBalance }
    );

    return res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

// GET /wallets/getwallets
exports.getAllWalltes = async (req, res) => {
  try {
    const { userId, type, from, to } = req.query;
    const query = {};
    if (userId) query.userId          = userId;
    if (type)   query.transactionType = type;
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to)   query.createdAt.$lte = new Date(to);
    }
    const transactions = await require("./Wallets_Schema")
      .find(query)
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /wallets/getwalletbyuser/:userId
exports.getWalletByUserId = async (req, res) => {
  try {
    const transactions = await require("./Wallets_Schema")
      .find({ userId: req.params.userId })
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateWalletByUserId = async (req, res) => {
  try {
    const updatedWallet = await WalletsService.updateWalletByUserId(req.params.userId, req.body);
    res.status(200).json({ success: true, data: updatedWallet });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteWalletByUserId = async (req, res) => {
  try {
    await WalletsService.deleteWalletByUserId(req.params.userId);
    res.status(200).json({ success: true, message: "Wallet deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
