import { Service } from "../providerServices/schema/service.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Booking } from "./schema/booking.model.js";

// Create a new booking
const createBooking = asyncHandler(async (req, res) => {
  const { serviceId, providerId, bookingDate, timeSlot, location, notes } =
    req.body;

  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  if (!serviceId || !providerId || !bookingDate || !timeSlot) {
    throw new apiError(400, "Missing required booking details");
  }

  // Check if service exists
  const service = await Service.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if provider exists
  const provider = await User.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  // Check if service is available at the requested time
  const requestedDate = new Date(bookingDate);
  if (!service.isAvailableAt(requestedDate, timeSlot)) {
    throw new apiError(400, "Service not available at the requested time");
  }

  // Calculate pricing
  const basePrice = service.calculatePrice(service.duration.estimated);
  const taxes = Math.round(basePrice * 0.18); // 18% tax
  const totalAmount = basePrice + taxes;

  const booking = await Booking.create({
    user: userId,
    service: serviceId,
    provider: providerId,
    bookingDate: requestedDate,
    timeSlot,
    location,
    pricing: {
      basePrice,
      taxes,
      totalAmount,
    },
    notes,
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate("user", "fullname email")
    .populate("service", "name category duration")
    .populate("provider", "fullname email");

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
  const { status } = req.body;
  const userId = req.user?._id;

  if (!bookingId || !status) {
    throw new apiError(400, "Booking ID and status are required");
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

  // Check authorization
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
  const { reason } = req.body;
  const userId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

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

  booking.status = "cancelled";
  booking.cancelledBy = isUser ? "user" : "provider";
  booking.cancellationReason = reason;
  booking.cancelledAt = new Date();

  await booking.save();

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Booking cancelled successfully"));
});

// Add rating and review
const addBookingRating = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { stars, review } = req.body;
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
  const service = await Service.findById(booking.service);
  if (service) {
    await service.updateRating(stars);
  }

  return res
    .status(200)
    .json(new apiResponse(200, booking, "Rating added successfully"));
});

// Get provider bookings
const getProviderBookings = asyncHandler(async (req, res) => {
  const providerId = req.user?._id;
  const { status, page = 1, limit = 10 } = req.query;

  if (!providerId) {
    throw new apiError(401, "Provider not authenticated");
  }

  const filter = { provider: providerId };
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

export {
  addBookingRating,
  cancelBooking,
  createBooking,
  getBookingById,
  getProviderBookings,
  getUserBookings,
  updateBookingStatus,
};
