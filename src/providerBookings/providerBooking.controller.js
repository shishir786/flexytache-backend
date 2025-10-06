import { Booking } from "../userBookings/schema/booking.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import EmailService from "../utility/email-service.js";
import { saveToLocal } from "../utility/local-storage.js";
import { ProviderBooking } from "./schema/providerBooking.model.js";

// Get all bookings for a provider
const getProviderBookings = asyncHandler(async (req, res) => {
  const providerId = req.user._id; // Get from authenticated provider
  const {
    status,
    page = 1,
    limit = 10,
    startDate,
    endDate,
    includeUserNotes = false,
  } = req.query;

  const options = {
    status,
    page,
    limit,
    startDate,
    endDate,
    includeUserNotes: includeUserNotes === "true",
  };

  const bookings = await ProviderBooking.getProviderBookings(
    providerId,
    options
  );

  return res.status(200).json(
    new apiResponse(
      200,
      {
        bookings: bookings.docs,
        pagination: {
          currentPage: bookings.page,
          totalPages: bookings.totalPages,
          totalBookings: bookings.totalDocs,
          hasNextPage: bookings.hasNextPage,
          hasPrevPage: bookings.hasPrevPage,
        },
      },
      "Provider bookings retrieved successfully"
    )
  );
});

// Get booking statistics for a provider
const getBookingStats = asyncHandler(async (req, res) => {
  const providerId = req.user._id;
  const { period = "month" } = req.query;

  const stats = await ProviderBooking.getBookingStats(providerId, period);

  return res
    .status(200)
    .json(
      new apiResponse(200, stats, "Booking statistics retrieved successfully")
    );
});

// Get specific booking details
const getBookingDetails = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user._id;

  const booking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  })
    .populate("user", "fullname email avatar phone")
    .populate("service", "name description category")
    .populate("userNote")
    .populate("originalBooking");

  if (!booking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, booking, "Booking details retrieved successfully")
    );
});

// Accept a booking request
const acceptBooking = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user._id;
  const { providerNotes } = req.body || {};

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  if (providerBooking.status !== "booking-request") {
    throw new apiError(400, "Only booking requests can be accepted");
  }

  // Accept the provider booking
  await providerBooking.acceptBooking();

  // Update provider notes if provided
  if (providerNotes) {
    providerBooking.providerNotes = providerNotes;
    await providerBooking.save();
  }

  // Update the original booking status
  await Booking.findByIdAndUpdate(bookingId, {
    status: "confirmed",
  });

  const updatedBooking = await ProviderBooking.findById(bookingId)
    .populate("user", "fullname email avatar")
    .populate("service", "name description");

  return res
    .status(200)
    .json(
      new apiResponse(200, updatedBooking, "Booking accepted successfully")
    );
});

// Reject a booking request
const rejectBooking = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user._id;
  const { rejectionReason } = req.body;

  if (!rejectionReason || rejectionReason.trim().length === 0) {
    throw new apiError(400, "Rejection reason is required");
  }

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  if (providerBooking.status !== "booking-request") {
    throw new apiError(400, "Only booking requests can be rejected");
  }

  // Reject the provider booking
  await providerBooking.rejectBooking(rejectionReason);

  // Update the original booking status
  await Booking.findByIdAndUpdate(bookingId, {
    status: "cancelled",
    cancelledBy: "provider",
    cancellationReason: rejectionReason,
    cancelledAt: new Date(),
  });

  const updatedBooking = await ProviderBooking.findById(bookingId)
    .populate("user", "fullname email avatar")
    .populate("service", "name description");

  return res
    .status(200)
    .json(
      new apiResponse(200, updatedBooking, "Booking rejected successfully")
    );
});

// Generate OTP for starting service
const generateServiceOTP = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user._id;

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  })
    .populate("user", "fullname email") // Get user details for email
    .populate("provider", "fullname") // Get provider name for email
    .populate("service", "name"); // Get service name for email

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  if (providerBooking.status !== "accepted") {
    throw new apiError(400, "Can only generate OTP for accepted bookings");
  }

  // Check if booking date is today or has passed
  const today = new Date();
  const bookingDate = new Date(providerBooking.bookingDate);
  today.setHours(0, 0, 0, 0);
  bookingDate.setHours(0, 0, 0, 0);

  if (bookingDate > today) {
    throw new apiError(400, "Cannot generate OTP before the booking date");
  }

  // Generate OTP
  await providerBooking.generateServiceOTP();

  // Update status to pending
  providerBooking.status = "pending";
  await providerBooking.save();

  // Update original booking status
  await Booking.findByIdAndUpdate(bookingId, {
    status: "pending",
  });

  // Send OTP email to user
  try {
    await EmailService.sendServiceOTPEmail(
      providerBooking.user.email,
      providerBooking.serviceOTP.code,
      providerBooking.user.fullname,
      providerBooking.provider.fullname,
      providerBooking.service.name
    );
    console.log(
      "✅ Service OTP email sent to user:",
      providerBooking.user.email
    );
  } catch (emailError) {
    console.error("❌ Failed to send OTP email:", emailError);
    // Don't fail the request if email fails, just log the error
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        otp: providerBooking.serviceOTP.code,
        expiresAt: providerBooking.serviceOTP.expiresAt,
        emailSent: true,
        userEmail: providerBooking.user.email,
      },
      "Service OTP generated and sent to user's email successfully"
    )
  );
});

// Start service with OTP verification
const startService = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { otpCode } = req.body;
  const providerId = req.user._id;

  if (!otpCode) {
    throw new apiError(400, "OTP code is required");
  }

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  if (providerBooking.status !== "pending") {
    throw new apiError(400, "Can only start service for pending bookings");
  }

  try {
    // Start service (this will verify OTP)
    await providerBooking.startService(otpCode);

    // Update original booking status
    await Booking.findByIdAndUpdate(bookingId, {
      status: "in-progress",
    });

    const updatedBooking = await ProviderBooking.findById(bookingId)
      .populate("user", "fullname email avatar")
      .populate("service", "name description");

    return res
      .status(200)
      .json(
        new apiResponse(200, updatedBooking, "Service started successfully")
      );
  } catch (error) {
    throw new apiError(400, error.message);
  }
});

// Complete service
const completeService = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { serviceDetails } = req.body;
  const providerId = req.user._id;

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  if (providerBooking.status !== "in-progress") {
    throw new apiError(400, "Can only complete services that are in progress");
  }

  // Handle service images upload
  const serviceImageUrls = [];
  if (req.files && req.files.length > 0) {
    for (const file of req.files) {
      const imageUpload = await saveToLocal(file.path);
      if (imageUpload) {
        serviceImageUrls.push(imageUpload.url);
      }
    }
  }

  // Prepare service details with uploaded images
  const processedServiceDetails = {
    workDescription: serviceDetails?.workDescription || "",
    additionalNotes: serviceDetails?.additionalNotes || "",
    beforeImages: serviceDetails?.beforeImages || [],
    afterImages: serviceImageUrls, // Use uploaded images as after images
    ...serviceDetails,
  };

  // Complete the service
  await providerBooking.completeService(processedServiceDetails);

  // Update original booking status
  await Booking.findByIdAndUpdate(bookingId, {
    status: "completed",
  });

  const updatedBooking = await ProviderBooking.findById(bookingId)
    .populate("user", "fullname email avatar")
    .populate("service", "name description");

  return res
    .status(200)
    .json(
      new apiResponse(200, updatedBooking, "Service completed successfully")
    );
});

// Cancel booking (can be done by provider before starting service)
const cancelBooking = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const { cancellationReason } = req.body;
  const providerId = req.user._id;

  if (!cancellationReason || cancellationReason.trim().length === 0) {
    throw new apiError(400, "Cancellation reason is required");
  }

  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  // Can only cancel if not completed
  if (providerBooking.status === "completed") {
    throw new apiError(400, "Cannot cancel completed services");
  }

  // Cancel provider booking
  providerBooking.status = "cancelled";
  providerBooking.rejectionReason = cancellationReason;
  await providerBooking.save();

  // Update original booking
  await Booking.findByIdAndUpdate(bookingId, {
    status: "cancelled",
    cancelledBy: "provider",
    cancellationReason: cancellationReason,
    cancelledAt: new Date(),
  });

  const updatedBooking = await ProviderBooking.findById(bookingId)
    .populate("user", "fullname email avatar")
    .populate("service", "name description");

  return res
    .status(200)
    .json(
      new apiResponse(200, updatedBooking, "Booking cancelled successfully")
    );
});

// Mark booking as completed by provider
const markProviderCompleted = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

  // Find the provider booking
  const providerBooking = await ProviderBooking.findOne({
    bookingId: bookingId,
    provider: providerId,
  });

  if (!providerBooking) {
    throw new apiError(404, "Provider booking not found");
  }

  // Check if booking is in valid state to be completed
  if (!["in-progress", "completed"].includes(providerBooking.status)) {
    throw new apiError(
      400,
      "Booking must be in-progress or completed to mark as completed"
    );
  }

  // Find corresponding user booking
  const booking = await Booking.findById(providerBooking.bookingId);
  if (!booking) {
    throw new apiError(404, "User booking not found");
  }

  // Mark provider as completed in both booking records
  booking.providerCompleted = true;
  booking.providerCompletedAt = new Date();
  await booking.save();

  // Use the provider booking method to check and transfer points
  await providerBooking.markProviderCompleted();

  const response = {
    providerBooking,
    pointsTransferred: providerBooking.pointsTransferred,
    message: providerBooking.pointsTransferred
      ? "Booking completed and points transferred!"
      : "Booking marked as completed. Waiting for user confirmation.",
  };

  return res
    .status(200)
    .json(new apiResponse(200, response, "Booking marked as completed"));
});

export {
  acceptBooking,
  cancelBooking,
  completeService,
  generateServiceOTP,
  getBookingDetails,
  getBookingStats,
  getProviderBookings,
  markProviderCompleted,
  rejectBooking,
  startService,
};
