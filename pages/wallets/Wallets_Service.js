const Wallets = require("./Wallets_Schema");

exports.createWallet = async (data) => {
  if (!data || Object.keys(data).length === 0) {
    throw new Error("Request body is missing");
  }

  const { transactionType, amount, userId } = data;

  if (!transactionType || !amount || !userId) {
    throw new Error("transactionType, amount and userId are required");
  }

  const lastTransaction = await Wallets.findOne({ userId }).sort({
    createdAt: -1,
  });

  let newBalance = lastTransaction ? lastTransaction.currentBalance : 0;

  if (transactionType === "credit") {
    newBalance += amount;
  } else if (transactionType === "debit") {
    if (newBalance < amount) {
      throw new Error("Insufficient balance");
    }

    newBalance -= amount;
  }

  data.currentBalance = newBalance;

  return await Wallets.create(data);
};

// GET ALL
exports.getAllTransactions = async () => {
  return await Wallets.find().populate("userId");
};

// UPDATE BY userId
exports.updateWalletByUserId = async (userId, data) => {
  if (!userId) {
    throw new Error("userId is required");
  }

  const updatedWallet = await Wallets.findOneAndUpdate(
    { userId: userId }, // condition
    data,
    { new: true }, // return updated document
  );

  if (!updatedWallet) {
    throw new Error("Wallet not found for this userId");
  }

  return updatedWallet;
};

// UPDATE
exports.updateWalltes = async (query, data) => {
  const transaction = await Wallets.findOneAndUpdate(query, data, {
    new: true,
  });

  if (!transaction) {
    throw new Error("Transaction not found");
  }

  return transaction;
};

// DELETE
exports.deleteWalletByUserId = async (userId) => {
  if (!userId) {
    throw new Error("userId is required");
  }

  const result = await Wallets.deleteMany({ userId: userId });

  if (result.deletedCount === 0) {
    throw new Error("No wallet records found for this userId");
  }

  return result;
};
