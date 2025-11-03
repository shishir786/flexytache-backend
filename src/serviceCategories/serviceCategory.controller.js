import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import { ServiceCategory } from "./schema/serviceCategory.model.js";

// Create Service Category (Admin only)
const createServiceCategory = asyncHandler(async (req, res) => {
  const { name, sortOrder } = req.body;

  if (!name) {
    throw new apiError(400, "Category name is required");
  }

  // Handle icon image upload
  const iconLocalPath = req.files?.icon?.[0]?.path;
  if (!iconLocalPath) {
    throw new apiError(400, "Category icon image is required");
  }

  const iconUpload = await saveToLocal(iconLocalPath);
  if (!iconUpload) {
    throw new apiError(500, "Icon upload failed");
  }

  // Generate slug for checking and creation
  const generatedSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  // Check if category already exists
  const existingCategory = await ServiceCategory.findOne({
    $or: [
      { name: { $regex: new RegExp(`^${name}$`, "i") } },
      { slug: generatedSlug },
    ],
  });

  if (existingCategory) {
    throw new apiError(409, "Category with this name already exists");
  }

  const category = await ServiceCategory.create({
    name,
    slug: generatedSlug,
    icon: iconUpload.url,
    sortOrder: sortOrder || 0,
  });

  return res
    .status(201)
    .json(
      new apiResponse(201, category, "Service category created successfully")
    );
});

// Get All Service Categories (Public)
const getAllServiceCategories = asyncHandler(async (req, res) => {
  const categories = await ServiceCategory.find({})
    .sort({ sortOrder: 1, name: 1 })
    .select("name slug icon sortOrder createdAt");

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        categories,
        "Service categories fetched successfully"
      )
    );
});

// Get featured categories (sortOrder 1..6) - Public
const getFeaturedServiceCategories = asyncHandler(async (req, res) => {
  // Return categories whose sortOrder is between 1 and 6 (inclusive), ordered by sortOrder
  const categories = await ServiceCategory.find({
    sortOrder: { $gte: 1, $lte: 6 },
  })
    .sort({ sortOrder: 1 })
    .select("name slug icon sortOrder ");

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        categories,
        "Featured categories fetched successfully"
      )
    );
});

// Get Service Category by ID or Slug (Public)
const getServiceCategory = asyncHandler(async (req, res) => {
  const { identifier } = req.params; // Can be ID or slug

  let category;

  // Check if it's a valid ObjectId
  if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
    category = await ServiceCategory.findById(identifier);
  } else {
    category = await ServiceCategory.findOne({ slug: identifier });
  }

  if (!category) {
    throw new apiError(404, "Service category not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, category, "Service category fetched successfully")
    );
});

// Update Service Category (Admin only)
const updateServiceCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, sortOrder } = req.body;

  const category = await ServiceCategory.findById(id);
  if (!category) {
    throw new apiError(404, "Service category not found");
  }

  // Check if new name conflicts with existing category
  if (name && name !== category.name) {
    const generatedSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const existingCategory = await ServiceCategory.findOne({
      _id: { $ne: id },
      $or: [
        { name: { $regex: new RegExp(`^${name}$`, "i") } },
        { slug: generatedSlug },
      ],
    });

    if (existingCategory) {
      throw new apiError(409, "Category with this name already exists");
    }
  }

  // Handle icon image upload (optional)
  const iconLocalPath = req.files?.icon?.[0]?.path;
  if (iconLocalPath) {
    const iconUpload = await saveToLocal(iconLocalPath);
    if (iconUpload) {
      category.icon = iconUpload.url;
    }
  }

  // Update fields
  if (name !== undefined) category.name = name;
  if (sortOrder !== undefined) category.sortOrder = sortOrder;

  await category.save();

  return res
    .status(200)
    .json(
      new apiResponse(200, category, "Service category updated successfully")
    );
});

// Delete Service Category (Admin only)
const deleteServiceCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await ServiceCategory.findById(id);
  if (!category) {
    throw new apiError(404, "Service category not found");
  }

  // Check if category is being used by any services
  // Note: You'll need to implement this check based on your service model
  // const servicesUsingCategory = await Service.countDocuments({ category: id });
  // if (servicesUsingCategory > 0) {
  //   throw new apiError(400, `Cannot delete category. ${servicesUsingCategory} services are using this category.`);
  // }

  await ServiceCategory.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Service category deleted successfully"));
});

// Reorder Categories (Admin only)
const reorderCategories = asyncHandler(async (req, res) => {
  const { categoryOrders } = req.body; // Array of { id, sortOrder }

  if (!Array.isArray(categoryOrders)) {
    throw new apiError(400, "categoryOrders must be an array");
  }

  // Update sort orders
  const updatePromises = categoryOrders.map(({ id, sortOrder }) =>
    ServiceCategory.findByIdAndUpdate(id, { sortOrder })
  );

  await Promise.all(updatePromises);

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Categories reordered successfully"));
});

export {
  createServiceCategory,
  deleteServiceCategory,
  getAllServiceCategories,
  getServiceCategory,
  reorderCategories,
  updateServiceCategory,
  getFeaturedServiceCategories,
};
