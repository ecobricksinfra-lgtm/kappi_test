const categoryService = require("./Category_Service");
const Menu            = require("../menu/Menu_Schema");

exports.createCategory = async (req, res) => {
  try {
    const data = req.body;
    if (data.type)            data.type = JSON.parse(data.type);
    if (data.assigned_stores) data.assigned_stores = JSON.parse(data.assigned_stores);
    if (req.file)             data.category_img = req.file.filename;
    const newCategory = await categoryService.createCategory(data);
    res.status(201).json({ success: true, message: "Category created successfully", data: newCategory });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.getAllCategory = async (req, res) => {
  try {
    const categories = await categoryService.getAllCategory();
    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCategoryById = async (req, res) => {
  try {
    const category = await categoryService.getCategoryById(req.params.id);
    res.status(200).json({ success: true, data: category });
  } catch (error) {
    res.status(404).json({ success: false, message: error.message });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const data = req.body;
    if (data.type)            data.type = JSON.parse(data.type);
    if (data.assigned_stores) data.assigned_stores = JSON.parse(data.assigned_stores);
    if (req.file)             data.category_img = req.file.filename;
    const updated = await categoryService.updateCategory(req.params.id, data);
    res.status(200).json({ success: true, message: "Category updated successfully", data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const deleted = await categoryService.deleteCategory(req.params.id);
    res.status(200).json({ success: true, message: "Category deleted successfully", data: deleted });
  } catch (error) {
    res.status(404).json({ success: false, message: error.message });
  }
};

// ── Assign category to stores — updates all products in this category ──────────
// PATCH /category/assign-stores/:id
// Body: { store_ids: ["STO-1","STO-2"], mode: "add"|"replace" }
exports.assignStores = async (req, res) => {
  try {
    const { id }   = req.params;
    const { store_ids = [], mode = "add" } = req.body;

    const category = await categoryService.getCategoryById(id);
    if (!category) return res.status(404).json({ success: false, message: "Category not found" });

    // Update category record
    const newStores = mode === "replace" ? store_ids : [
      ...new Set([...(category.assigned_stores || []), ...store_ids])
    ];
    await categoryService.updateCategory(id, { assigned_stores: newStores });

    // Bulk-update all products in this category
    const bulkResult = await Menu.updateMany(
      { category: category.category_name },
      mode === "replace"
        ? { $set:      { available_store: store_ids } }
        : { $addToSet: { available_store: { $each: store_ids } } }
    );

    res.status(200).json({
      success: true,
      message: `Category assigned to ${store_ids.length} store(s). ${bulkResult.modifiedCount} products updated.`,
      data: { assigned_stores: newStores, products_updated: bulkResult.modifiedCount },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Bulk upload products from CSV array ───────────────────────────────────────
// POST /category/bulk-upload-products
// Body: { products: [{product_name, category, type, price, status, store_ids}] }
exports.bulkUploadProducts = async (req, res) => {
  try {
    const { products = [] } = req.body;
    if (!products.length) return res.status(400).json({ success: false, message: "No products provided" });

    const MenuSchema = require("../menu/Menu_Schema");
    let created = 0; let errors = [];

    for (const p of products) {
      try {
        const counter = await MenuSchema.countDocuments();
        await MenuSchema.create({
          productId:       `PRD-${String(counter + 1).padStart(3, "0")}`,
          product_name:    p.product_name,
          category:        p.category || "",
          type:            p.type || "",
          price:           Number(p.price) || 0,
          status:          p.status || "Available",
          available_store: Array.isArray(p.store_ids) ? p.store_ids : [p.store_ids].filter(Boolean),
          description:     p.description || "",
          tags:            Array.isArray(p.tags) ? p.tags : [],
        });
        created++;
      } catch (e) {
        errors.push({ name: p.product_name, error: e.message });
      }
    }

    res.status(200).json({
      success: true,
      message: `${created} products created, ${errors.length} failed.`,
      data: { created, errors },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
