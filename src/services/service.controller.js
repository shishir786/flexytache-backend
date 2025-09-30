import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { uploadToCloudinary } from "../utility/cloudinary.js";
import { Service } from "./schema/service.model.js";

// Create a new service
const createService = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    category,
    subcategory,
    pricing,
    duration,
    availability,
    location,
    requirements,
    tags,
  } = req.body;

  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  if (
    !name ||
    !description ||
    !category ||
    !pricing?.basePrice ||
    !duration?.estimated
  ) {
    throw new apiError(400, "Missing required service details");
  }

  // Handle image uploads if provided
  let mediaImages = [];
  if (req.files?.images) {
    const imageFiles = Array.isArray(req.files.images)
      ? req.files.images
      : [req.files.images];

    for (const file of imageFiles) {
      const uploadResult = await uploadToCloudinary(file.tempFilePath);
      if (uploadResult) {
        mediaImages.push({
          url: uploadResult.secure_url,
          description: file.originalname,
        });
      }
    }
  }

  const service = await Service.create({
    name,
    description,
    category,
    subcategory,
    pricing,
    duration,
    availability,
    location,
    requirements,
    media: {
      images: mediaImages,
      thumbnailImage: mediaImages.length > 0 ? mediaImages[0].url : null,
    },
    tags: Array.isArray(tags)
      ? tags
      : tags?.split(",").map((tag) => tag.trim()),
    createdBy: userId,
  });

  return res
    .status(201)
    .json(new apiResponse(201, service, "Service created successfully"));
});

// Get all services with filtering and pagination
const getAllServices = asyncHandler(async (req, res) => {
  const {
    category,
    city,
    pincode,
    page = 1,
    limit = 10,
    sortBy = "createdAt",
    sortOrder = "desc",
    search,
    isPopular,
    isFeatured,
    minPrice,
    maxPrice,
  } = req.query;

  // Build filter object
  const filter = {
    isActive: true,
    approvalStatus: "approved",
  };

  if (category) {
    filter.category = category;
  }

  if (city) {
    filter["location.serviceAreas.city"] = { $regex: city, $options: "i" };
  }

  if (pincode) {
    filter["location.serviceAreas.pincode"] = pincode;
  }

  if (isPopular === "true") {
    filter.isPopular = true;
  }

  if (isFeatured === "true") {
    filter.isFeatured = true;
  }

  if (minPrice || maxPrice) {
    filter["pricing.basePrice"] = {};
    if (minPrice) filter["pricing.basePrice"].$gte = parseFloat(minPrice);
    if (maxPrice) filter["pricing.basePrice"].$lte = parseFloat(maxPrice);
  }

  // Text search
  if (search) {
    filter.$text = { $search: search };
  }

  // Sort object
  const sort = {};
  sort[sortBy] = sortOrder === "desc" ? -1 : 1;

  const services = await Service.find(filter)
    .populate("createdBy", "fullname email")
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Service.countDocuments(filter);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        services,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        total,
      },
      "Services retrieved successfully"
    )
  );
});

// Get service by ID
const getServiceById = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  const service = await Service.findById(serviceId)
    .populate("createdBy", "fullname email")
    .populate("providers", "fullname email avatar ratings");

  if (!service) {
    throw new apiError(404, "Service not found");
  }

  return res
    .status(200)
    .json(new apiResponse(200, service, "Service retrieved successfully"));
});

// Update service
const updateService = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const userId = req.user?._id;

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user is authorized to update this service
  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to update this service");
  }

  const updateData = { ...req.body };

  // Handle new image uploads
  if (req.files?.images) {
    const imageFiles = Array.isArray(req.files.images)
      ? req.files.images
      : [req.files.images];
    const newImages = [];

    for (const file of imageFiles) {
      const uploadResult = await uploadToCloudinary(file.tempFilePath);
      if (uploadResult) {
        newImages.push({
          url: uploadResult.secure_url,
          description: file.originalname,
        });
      }
    }

    updateData.media = {
      ...service.media,
      images: [...service.media.images, ...newImages],
    };

    if (!updateData.media.thumbnailImage && newImages.length > 0) {
      updateData.media.thumbnailImage = newImages[0].url;
    }
  }

  // Handle tags
  if (updateData.tags && typeof updateData.tags === "string") {
    updateData.tags = updateData.tags.split(",").map((tag) => tag.trim());
  }

  const updatedService = await Service.findByIdAndUpdate(
    serviceId,
    updateData,
    { new: true, runValidators: true }
  );

  return res
    .status(200)
    .json(new apiResponse(200, updatedService, "Service updated successfully"));
});

// Delete service
const deleteService = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const userId = req.user?._id;

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user is authorized to delete this service
  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to delete this service");
  }

  // Soft delete by setting isActive to false
  service.isActive = false;
  await service.save();

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Service deleted successfully"));
});

// Get services by category
const getServicesByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { page = 1, limit = 10 } = req.query;

  if (!category) {
    throw new apiError(400, "Category is required");
  }

  const services = await Service.find({
    category,
    isActive: true,
    approvalStatus: "approved",
  })
    .populate("createdBy", "fullname email")
    .sort({ "ratings.average": -1, createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Service.countDocuments({
    category,
    isActive: true,
    approvalStatus: "approved",
  });

  return res.status(200).json(
    new apiResponse(
      200,
      {
        services,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        total,
      },
      "Services by category retrieved successfully"
    )
  );
});

// Get popular services
const getPopularServices = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;

  const services = await Service.findPopular(parseInt(limit));

  return res
    .status(200)
    .json(
      new apiResponse(200, services, "Popular services retrieved successfully")
    );
});

// Get services by location
const getServicesByLocation = asyncHandler(async (req, res) => {
  const { city, pincode } = req.query;
  const { page = 1, limit = 10 } = req.query;

  if (!city && !pincode) {
    throw new apiError(400, "City or pincode is required");
  }

  const services = await Service.findByLocation(city, pincode)
    .populate("createdBy", "fullname email")
    .sort({ "ratings.average": -1, createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        services,
        "Services by location retrieved successfully"
      )
    );
});

// Search services
const searchServices = asyncHandler(async (req, res) => {
  const { query, page = 1, limit = 10 } = req.query;

  if (!query) {
    throw new apiError(400, "Search query is required");
  }

  const services = await Service.find({
    $text: { $search: query },
    isActive: true,
    approvalStatus: "approved",
  })
    .populate("createdBy", "fullname email")
    .sort({ score: { $meta: "textScore" } })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Service.countDocuments({
    $text: { $search: query },
    isActive: true,
    approvalStatus: "approved",
  });

  return res.status(200).json(
    new apiResponse(
      200,
      {
        services,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        total,
      },
      "Search results retrieved successfully"
    )
  );
});

// Get user's services
const getUserServices = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const { page = 1, limit = 10, status } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  const filter = { createdBy: userId };
  if (status) {
    filter.approvalStatus = status;
  }

  const services = await Service.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Service.countDocuments(filter);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        services,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        total,
      },
      "User services retrieved successfully"
    )
  );
});

export {
  createService,
  deleteService,
  getAllServices,
  getPopularServices,
  getServiceById,
  getServicesByCategory,
  getServicesByLocation,
  getUserServices,
  searchServices,
  updateService,
};
