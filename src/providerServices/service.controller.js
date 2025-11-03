import mongoose from "mongoose";
import { ServiceCategory } from "../serviceCategories/schema/serviceCategory.model.js";
import { Provider } from "../users/schema/provider.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import { ProviderService } from "./schema/providerService.model.js";

// Create a new service
const createService = asyncHandler(async (req, res) => {
  const { title, pointsPrice, category, details } = req.body;

  const userId = req.user?._id;
  const userRole = req.user?.role;

  // Check if user is authenticated and is a provider
  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can create services");
  }

  // Validate required fields
  if (!title || !pointsPrice || !category || !details) {
    throw new apiError(
      400,
      "Missing required fields: title, pointsPrice, category, and details are required"
    );
  }

  // Validate points price
  const parsedPointsPrice = parseInt(pointsPrice);
  if (isNaN(parsedPointsPrice) || parsedPointsPrice < 1) {
    throw new apiError(400, "Points price must be a positive integer");
  }

  // Validate that category exists
  const categoryExists = await ServiceCategory.findById(category);
  if (!categoryExists) {
    throw new apiError(400, "Invalid service category");
  }

  // Check service listing limits based on membership
  const provider = await Provider.findById(userId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  // Count current services for this provider
  const currentServiceCount = await ProviderService.countDocuments({
    createdBy: userId,
  });

  // Check limits: Premium members = unlimited, Standard members = 2 services max
  if (!provider.isPremiumMember && currentServiceCount >= 2) {
    throw new apiError(
      403,
      "Service limit reached. Standard members can list maximum 2 services. Upgrade to Premium for unlimited services."
    );
  }

  // Handle service photo upload
  let servicePhotoUrl = null;
  if (req.file) {
    const uploadResult = await saveToLocal(req.file.path);
    if (uploadResult) {
      servicePhotoUrl = uploadResult.url;
    }
  }

  const service = await ProviderService.create({
    name: title,
    description: details,
    category,
    pointsPrice: parsedPointsPrice,
    createdBy: userId,
    servicePhoto: servicePhotoUrl, // Add photo URL if uploaded
  });

  // Populate category information for response
  await service.populate("category", "name slug icon");

  return res
    .status(201)
    .json(new apiResponse(201, service, "Service created successfully"));
});

// Get all services with filtering and pagination
const getAllServices = asyncHandler(async (req, res) => {
  const {
    category,
    page = 1,
    limit = 10,
    sortBy = "createdAt",
    sortOrder = "desc",
    search,
    minPrice,
    maxPrice,
  } = req.query;

  // Build filter object
  const filter = {};

  if (category) {
    filter.category = category;
  }

  if (minPrice || maxPrice) {
    filter["pointsPrice"] = {};
    if (minPrice) filter["pointsPrice"].$gte = parseInt(minPrice);
    if (maxPrice) filter["pointsPrice"].$lte = parseInt(maxPrice);
  }

  // Text search on name and description
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  // Sort object
  const sort = {};
  sort[sortBy] = sortOrder === "desc" ? -1 : 1;

  const services = await ProviderService.find(filter)
    .populate("createdBy", "fullname email")
    .populate("category", "name slug icon")
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await ProviderService.countDocuments(filter);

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

// Get all services for a specific provider (public)
const getServicesByProvider = asyncHandler(async (req, res) => {
  const { providerId } = req.params;
  const { page = 1, limit = 12, search } = req.query;

  if (!providerId) throw new apiError(400, "Provider ID is required");
  if (!mongoose.Types.ObjectId.isValid(providerId))
    throw new apiError(400, "Invalid provider ID format");

  const filter = { createdBy: providerId };
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  const services = await ProviderService.find(filter)
    .populate("category", "name slug icon")
    .populate("createdBy", "fullname avatar")
    .sort({ createdAt: -1 })
    .limit(parseInt(limit))
    .skip((parseInt(page) - 1) * parseInt(limit))
    .lean();

  const total = await ProviderService.countDocuments(filter);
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

  if (!mongoose.Types.ObjectId.isValid(serviceId)) {
    throw new apiError(400, "Invalid service ID format");
  }

  const service = await ProviderService.findById(serviceId)
    .populate("createdBy", "fullname email")
    .populate("category", "name slug icon");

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
  const userRole = req.user?.role;

  // Check if user is a provider
  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can update services");
  }

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user is authorized to update this service
  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to update this service");
  }

  const { title, pointsPrice, category, details } = req.body;

  // Build update object with only allowed fields
  const updateData = {};
  if (title) updateData.name = title;
  if (details) updateData.description = details;
  if (category) {
    // Validate category exists
    const categoryExists = await ServiceCategory.findById(category);
    if (!categoryExists) {
      throw new apiError(400, "Invalid service category");
    }
    updateData.category = category;
  }
  if (pointsPrice) {
    const parsedPointsPrice = parseInt(pointsPrice);
    if (isNaN(parsedPointsPrice) || parsedPointsPrice < 1) {
      throw new apiError(400, "Points price must be a positive integer");
    }
    updateData.pointsPrice = parsedPointsPrice;
  }

  // Handle service photo update
  if (req.file) {
    const uploadResult = await saveToLocal(req.file.path);
    if (uploadResult) {
      updateData.servicePhoto = uploadResult.url;
    }
  }

  const updatedService = await ProviderService.findByIdAndUpdate(
    serviceId,
    updateData,
    { new: true, runValidators: true }
  )
    .populate("createdBy", "fullname email")
    .populate("category", "name slug icon");

  return res
    .status(200)
    .json(new apiResponse(200, updatedService, "Service updated successfully"));
});

// Delete service
const deleteService = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const userId = req.user?._id;
  const userRole = req.user?.role;

  // Check if user is a provider
  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can delete services");
  }

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user is authorized to delete this service
  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to delete this service");
  }

  // Delete the service permanently
  await ProviderService.findByIdAndDelete(serviceId);

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Service deleted successfully"));
});

// Get services by category
const getServicesByCategory = asyncHandler(async (req, res) => {
  let { category } = req.params;
  const { page = 1, limit = 10 } = req.query;

  if (!category) {
    throw new apiError(400, "Category is required");
  }

  // Accept either ObjectId, slug, or name for the :category param.
  // If the param is not a valid ObjectId, try to resolve it to a category _id
  let categoryId = category;
  if (!mongoose.Types.ObjectId.isValid(category)) {
    // Try slug or exact (case-insensitive) name match
    const cat = await ServiceCategory.findOne({
      $or: [
        { slug: category },
        { name: { $regex: `^${category}$`, $options: "i" } },
      ],
    });

    if (!cat) {
      // No matching category by slug/name — return empty page (consistent with frontend expectations)
      return res
        .status(200)
        .json(
          new apiResponse(
            200,
            {
              services: [],
              totalPages: 0,
              currentPage: parseInt(page),
              total: 0,
            },
            "Services by category retrieved successfully"
          )
        );
    }

    categoryId = cat._id;
  }

  const services = await ProviderService.find({ category: categoryId })
    .populate("createdBy", "fullname email")
    .populate("category", "name slug icon")
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await ProviderService.countDocuments({ category: categoryId });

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

// Get popular services (most recent active services)
const getPopularServices = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;

  const services = await ProviderService.find({})
    .populate("category", "name slug icon")
    .populate("createdBy", "fullname email")
    .sort({ averageRating: -1, totalReviews: -1, createdAt: -1 }) // Sort by rating first, then by date
    .limit(parseInt(limit));

  return res
    .status(200)
    .json(
      new apiResponse(200, services, "Popular services retrieved successfully")
    );
});

const getServicesByLocation = asyncHandler(async (req, res) => {
  throw new apiError(
    400,
    "Location-based search is not available. Use category or general search instead."
  );
});

// Search services
const searchServices = asyncHandler(async (req, res) => {
  const { query, page = 1, limit = 10 } = req.query;

  if (!query) {
    throw new apiError(400, "Search query is required");
  }

  const searchFilter = {
    $or: [
      { name: { $regex: query, $options: "i" } },
      { description: { $regex: query, $options: "i" } },
    ],
  };

  const services = await ProviderService.find(searchFilter)
    .populate("createdBy", "fullname email")
    .populate("category", "name slug icon")
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await ProviderService.countDocuments(searchFilter);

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

// Get user's services (Provider only)
const getUserServices = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const userRole = req.user?.role;
  const { page = 1, limit = 10, status } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Check if user is a provider
  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can access their services");
  }

  const filter = { createdBy: userId };
  if (status) {
    filter.status = status;
  }

  const services = await ProviderService.find(filter)
    .populate("category", "name slug icon")
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await ProviderService.countDocuments(filter);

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

// Update service status (for providers)
const updateServiceStatus = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { status } = req.body;
  const userId = req.user?._id;
  const userRole = req.user?.role;

  // Check if user is a provider
  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can update service status");
  }

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  if (!status) {
    throw new apiError(400, "Status is required");
  }

  // Validate status values
  const validStatuses = ["pending", "in progress", "completed"];
  if (!validStatuses.includes(status)) {
    throw new apiError(
      400,
      "Invalid status value. Must be: pending, in progress, or completed"
    );
  }

  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user is authorized to update this service
  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to update this service");
  }

  // Update the status
  service.status = status;
  await service.save();

  return res
    .status(200)
    .json(new apiResponse(200, service, "Service status updated successfully"));
});

// Get bookings for a specific service (for providers)
const getServiceBookings = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { page = 1, limit = 10, status } = req.query;
  const userRole = req.user?.role;
  const userId = req.user?._id;

  // Check if user is a provider
  if (userRole !== "provider") {
    throw new apiError(403, "Only providers can view service bookings");
  }

  if (!serviceId) {
    throw new apiError(400, "Service ID is required");
  }

  // Verify the service belongs to the provider
  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  if (service.createdBy.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to view bookings for this service");
  }

  const filter = { service: serviceId };
  if (status) {
    filter.status = status;
  }

  // Get bookings
  const bookings = await Booking.find(filter)
    .populate("user", "fullname email phone")
    .populate("service", "name description")
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const total = await Booking.countDocuments(filter);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        bookings,
        totalPages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        total,
      },
      "Service bookings retrieved successfully"
    )
  );
});

const incrementServiceCompletedJobs = asyncHandler(async (serviceId) => {
  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  await service.incrementCompletedJobs();
  return service;
});

export {
  createService,
  deleteService,
  getAllServices,
  getPopularServices,
  getServiceBookings,
  getServiceById,
  getServicesByCategory,
  getServicesByLocation,
  getServicesByProvider,
  getUserServices,
  incrementServiceCompletedJobs,
  searchServices,
  updateService,
  updateServiceStatus,
};
