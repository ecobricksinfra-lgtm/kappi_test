const Service = require("./Attraction_Service");

exports.createAttraction = async (req, res) => {
  try {
    const data = { ...req.body, created_by: req.member?.memberId || null };
    const attraction = await Service.createAttraction(data);
    res.status(201).json({ success: true, data: attraction });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.getAllAttractions = async (req, res) => {
  try {
    const { status, city, category, store } = req.query;
    const attractions = await Service.getAllAttractions({ status, city, category, store });
    res.status(200).json({ success: true, count: attractions.length, data: attractions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAttractionById = async (req, res) => {
  try {
    const a = await Service.getAttractionById(req.params.attractionID);
    res.status(200).json({ success: true, data: a });
  } catch (err) {
    res.status(404).json({ success: false, message: err.message });
  }
};

exports.updateAttractionById = async (req, res) => {
  try {
    const a = await Service.updateAttractionById(req.params.attractionID, req.body);
    res.status(200).json({ success: true, data: a });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.toggleStatus = async (req, res) => {
  try {
    const a = await Service.toggleStatus(req.params.attractionID);
    res.status(200).json({ success: true, data: a });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.deleteAttractionById = async (req, res) => {
  try {
    await Service.deleteAttractionById(req.params.attractionID);
    res.status(200).json({ success: true, message: "Attraction deleted" });
  } catch (err) {
    res.status(404).json({ success: false, message: err.message });
  }
};
