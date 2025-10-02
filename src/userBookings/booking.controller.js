import { ProviderService } from "../providerServices/schema/providerService.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Booking } from "./schema/booking.model.js";

// Create a new booking
const createBooking = asyncHandler(async (req, res) => {
  const {
    serviceId,
    bookingDate,
    location, // Can be string address or object with coordinates
    notes,
  } = req.body || {};

  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Only require serviceId, bookingDate, and location
  if (!serviceId || !bookingDate || !location) {
    throw new apiError(
      400,
      "Missing required fields: serviceId, bookingDate, and location"
    );
  }

  // Check if service exists
  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Get provider from service
  const providerId = service.createdBy;

  // Validate booking date is in the future
  const requestedDate = new Date(bookingDate);
  const now = new Date();
  if (requestedDate <= now) {
    throw new apiError(400, "Booking date must be in the future");
  }

  // Prepare location object
  let locationData;
  if (typeof location === "string") {
    // If location is a string (typed address)
    locationData = {
      address: location,
      coordinates: {
        latitude: undefined,
        longitude: undefined,
      },
    };
  } else if (typeof location === "object") {
    // If location is an object (from map with coordinates)
    locationData = {
      address: location.address || "",
      coordinates: {
        latitude: location.latitude || location.coordinates?.latitude,
        longitude: location.longitude || location.coordinates?.longitude,
      },
    };
  }

  // Validate locationData
  if (!locationData || !locationData.address) {
    throw new apiError(400, "Invalid location format");
  }

  const booking = await Booking.create({
    user: userId,
    service: serviceId,
    provider: providerId,
    bookingDate: requestedDate,
    location: locationData,
    notes: notes || "",
    // Default values - can be updated later
    status: "pending",
    paymentStatus: "pending",
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate("user", "fullName email")
    .populate("service", "title category pricing description")
    .populate("provider", "fullName email");

  return res
    .status(201)
    .json(
      new apiResponse(201, populatedBooking, "Booking created successfully")
    );
});

// Get all bookings for a user
const getUserBookings = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const { status, page = 1, limit = 10 } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  const filter = { user: userId };
  if (status) {
    filter.status = status;
  }

  const bookings = await Booking.find(filter)
    .populate("service", "name category duration pricing")
    .populate("provider", "fullname email")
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
        currentPage: page,
        total,
      },
      "Bookings retrieved successfully"
    )
  );
});

// Get booking details by ID
const getBookingById = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const userId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

  const booking = await Booking.findById(bookingId)
    .populate("user", "fullname email")
    .populate("service", "name category description duration pricing")
    .populate("provider", "fullname email");

  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Check if user is authorized to view this booking
  if (
    booking.user._id.toString() !== userId.toString() &&
    booking.provider._id.toString() !== userId.toString()
  ) {
    throw new apiError(403, "Not authorized to view this booking");
  }

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Booking retrieved successfully"));
});

// Update booking status
const updateBookingStatus = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { status } = req.body || {};
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!bookingId || !status) {
    throw new apiError(400, "Booking ID and status are required");
  }

  // Only providers can update booking status
  if (userRole !== "provider") {
    throw new apiError(
      403,
      "Access denied. Only providers can update booking status"
    );
  }

  const validStatuses = [
    "pending",
    "confirmed",
    "in-progress",
    "completed",
    "cancelled",
  ];
  if (!validStatuses.includes(status)) {
    throw new apiError(400, "Invalid status");
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Check authorization - ensure this provider owns the booking
  if (booking.provider.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to update this booking");
  }

  await booking.updateStatus(status);

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Booking status updated successfully"));
});

// Cancel booking
const cancelBooking = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { reason, details } = req.body || {};
  const userId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

  // Predefined cancellation reasons for validation
  const validCancellationReasons = [
    "No longer need the service",
    "Contractor is note doing the task as I asked",
    "The cleaning needs are more than we originally discussed.",
    "The cost is currently outside my budget.",
    "There are some safety concerns I need to address first.",
    "I can't provide access to the property as planned.",
    "Other", // For custom reasons
  ];

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Check if user can cancel this booking
  const isUser = booking.user.toString() === userId.toString();
  const isProvider = booking.provider.toString() === userId.toString();

  if (!isUser && !isProvider) {
    throw new apiError(403, "Not authorized to cancel this booking");
  }

  if (!booking.canBeCancelled()) {
    throw new apiError(400, "Booking cannot be cancelled at this time");
  }

  // Set cancellation reason - use provided reason or default
  let cancellationReason = reason || "No reason provided";

  // If details are provided (from the Details text area), append them
  if (details && details.trim()) {
    cancellationReason += ` - Additional details: ${details.trim()}`;
  }

  booking.status = "cancelled";
  booking.cancelledBy = isUser ? "user" : "provider";
  booking.cancellationReason = cancellationReason;
  booking.cancelledAt = new Date();

  await booking.save();

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Booking cancelled successfully"));
});

// Add rating and review
const addBookingRating = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { stars, review } = req.body || {};
  const userId = req.user?._id;

  if (!bookingId || !stars) {
    throw new apiError(400, "Booking ID and rating are required");
  }

  if (stars < 1 || stars > 5) {
    throw new apiError(400, "Rating must be between 1 and 5");
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Only user can rate the booking
  if (booking.user.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to rate this booking");
  }

  // Can only rate completed bookings
  if (booking.status !== "completed") {
    throw new apiError(400, "Can only rate completed bookings");
  }

  // Check if already rated
  if (booking.rating.stars) {
    throw new apiError(400, "Booking already rated");
  }

  booking.rating = {
    stars,
    review,
    ratedAt: new Date(),
  };

  await booking.save();

  // Update service rating
  const service = await ProviderService.findById(booking.service);
  if (service) {
    await service.updateRating(stars);
  }

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Rating added successfully"));
});

// Get provider bookings
const getProviderBookings = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const userRole = req.user?.role;
  const { status, page = 1, limit = 10 } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Check if the authenticated user is a provider
  if (userRole !== "provider") {
    throw new apiError(
      403,
      "Access denied. Only providers can view provider bookings"
    );
  }

  const filter = { provider: userId };
  if (status) {
    filter.status = status;
  }

  const bookings = await Booking.find(filter)
    .populate("user", "fullname email")
    .populate("service", "name category duration pricing")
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
        currentPage: page,
        total,
      },
      "Provider bookings retrieved successfully"
    )
  );
});

// Get valid cancellation reasons for UI
const getCancellationReasons = asyncHandler(async (req, res) => {
  const cancellationReasons = [
    "No longer need the service",
    "Contractor is note doing the task as I asked",
    "The cleaning needs are more than we originally discussed.",
    "The cost is currently outside my budget.",
    "There are some safety concerns I need to address first.",
    "I can't provide access to the property as planned.",
  ];

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { reasons: cancellationReasons },
        "Cancellation reasons retrieved successfully"
      )
    );
});

export {
  addBookingRating,
  cancelBooking,
  createBooking,
  getBookingById,
  getCancellationReasons,
  getProviderBookings,
  getUserBookings,
  updateBookingStatus,
};
