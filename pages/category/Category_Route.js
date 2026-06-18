const express = require("express");
const router  = express.Router();
const CategoryController   = require("./Category_Controller");
const { authMiddleware }   = require("../../middleware/Auth");
const uploadCategoryImage  = require("../../middleware/Upload.js")("category");

router.post("/createcategory",
  authMiddleware,
  uploadCategoryImage.single("category_img"),
  CategoryController.createCategory
);

router.get("/getallcategory",  CategoryController.getAllCategory);
router.get("/getcategory/:id", CategoryController.getCategoryById);

router.put("/updatecategory/:id",
  authMiddleware,
  uploadCategoryImage.single("category_img"),
  CategoryController.updateCategory
);

router.delete("/deletecategory/:id", authMiddleware, CategoryController.deleteCategory);

// Assign category to stores + bulk-update products (Issue #2)
router.patch("/assign-stores/:id",   authMiddleware, CategoryController.assignStores);

// Bulk upload products from CSV/JSON (Issue #2)
router.post("/bulk-upload-products", authMiddleware, CategoryController.bulkUploadProducts);

module.exports = router;
