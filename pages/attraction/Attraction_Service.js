const Attraction = require("./Attraction_Schema");

const genID = async () => {
  const count = await Attraction.countDocuments();
  return `ATT-${String(count + 1).padStart(4, "0")}`;
};

exports.createAttraction = async (data) => {
  const attractionID = await genID();
  return await Attraction.create({ ...data, attractionID });
};

exports.getAllAttractions = async (filters = {}) => {
  const query = {};
  if (filters.status)   query.status   = filters.status;
  if (filters.city)     query.city     = new RegExp(filters.city, "i");
  if (filters.category) query.category = filters.category;
  if (filters.store)    query.linked_store = filters.store;
  return await Attraction.find(query).sort({ createdAt: -1 });
};

exports.getAttractionById = async (attractionID) => {
  const a = await Attraction.findOne({ attractionID });
  if (!a) throw new Error("Attraction not found");
  return a;
};

exports.updateAttractionById = async (attractionID, data) => {
  const a = await Attraction.findOneAndUpdate(
    { attractionID }, data, { new: true, runValidators: true }
  );
  if (!a) throw new Error("Attraction not found");
  return a;
};

exports.toggleStatus = async (attractionID) => {
  const a = await Attraction.findOne({ attractionID });
  if (!a) throw new Error("Attraction not found");
  a.status = a.status === "Active" ? "Inactive" : "Active";
  return await a.save();
};

exports.deleteAttractionById = async (attractionID) => {
  const a = await Attraction.findOneAndDelete({ attractionID });
  if (!a) throw new Error("Attraction not found");
  return a;
};
