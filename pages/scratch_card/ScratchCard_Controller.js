const ScratchCardService = require("./ScratchCard_Service");

// POST /scratchcard/create
exports.createScratchCard = async (req, res) => {
  try {
    const data = {
      ...req.body,
      created_by: req.member?.memberId || null,
    };
    const card = await ScratchCardService.createScratchCard(data);
    return res.status(201).json({ success: true, data: card });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// GET /scratchcard/all
exports.getAllScratchCards = async (req, res) => {
  try {
    // Auto-expire stale cards on every fetch
    await ScratchCardService.autoExpire();

    const { status, brand_name, offer_type } = req.query;
    const cards = await ScratchCardService.getAllScratchCards({
      status,
      brand_name,
      offer_type,
    });
    return res.status(200).json({ success: true, data: cards });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /scratchcard/:cardId
exports.getScratchCardById = async (req, res) => {
  try {
    const card = await ScratchCardService.getScratchCardById(req.params.cardId);
    return res.status(200).json({ success: true, data: card });
  } catch (err) {
    return res.status(404).json({ success: false, message: err.message });
  }
};

// PUT /scratchcard/update/:cardId
exports.updateScratchCard = async (req, res) => {
  try {
    const card = await ScratchCardService.updateScratchCard(
      req.params.cardId,
      req.body
    );
    return res.status(200).json({ success: true, data: card });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// PUT /scratchcard/toggle/:cardId
exports.toggleStatus = async (req, res) => {
  try {
    const card = await ScratchCardService.toggleStatus(req.params.cardId);
    return res.status(200).json({ success: true, data: card });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};

// DELETE /scratchcard/delete/:cardId
exports.deleteScratchCard = async (req, res) => {
  try {
    await ScratchCardService.deleteScratchCard(req.params.cardId);
    return res.status(200).json({ success: true, message: "Scratch card deleted" });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
};
