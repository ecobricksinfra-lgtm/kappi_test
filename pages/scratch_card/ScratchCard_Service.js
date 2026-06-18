const ScratchCard = require("./ScratchCard_Schema");

// CREATE
exports.createScratchCard = async (data) => {
  const card = await ScratchCard.create(data);
  return card;
};

// GET ALL — with optional filters
exports.getAllScratchCards = async (filters = {}) => {
  const query = {};

  if (filters.status)      query.status      = filters.status;
  if (filters.brand_name)  query.brand_name  = new RegExp(filters.brand_name, "i");
  if (filters.offer_type)  query.offer_type  = filters.offer_type;

  return await ScratchCard.find(query).sort({ createdAt: -1 });
};

// GET BY ID
exports.getScratchCardById = async (cardId) => {
  const card = await ScratchCard.findOne({ cardId });
  if (!card) throw new Error("Scratch card not found");
  return card;
};

// UPDATE
exports.updateScratchCard = async (cardId, data) => {
  const card = await ScratchCard.findOneAndUpdate(
    { cardId },
    data,
    { new: true, runValidators: true }
  );
  if (!card) throw new Error("Scratch card not found");
  return card;
};

// TOGGLE STATUS
exports.toggleStatus = async (cardId) => {
  const card = await ScratchCard.findOne({ cardId });
  if (!card) throw new Error("Scratch card not found");

  const next = card.status === "Active" ? "Inactive" : "Active";
  card.status = next;
  await card.save();
  return card;
};

// DELETE
exports.deleteScratchCard = async (cardId) => {
  const result = await ScratchCard.findOneAndDelete({ cardId });
  if (!result) throw new Error("Scratch card not found");
  return result;
};

// Auto-expire cards past their valid_until date
exports.autoExpire = async () => {
  const result = await ScratchCard.updateMany(
    { valid_until: { $lt: new Date() }, status: { $ne: "Expired" } },
    { status: "Expired" }
  );
  return result.modifiedCount;
};
