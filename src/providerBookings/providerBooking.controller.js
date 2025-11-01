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
  const { period = "month", startDate, endDate } = req.query;
  // Allow callers to request stats for a custom date range by passing
  // startDate and/or endDate (ISO strings). If provided, these override
  // the period parameter.
  // Special behaviour: when no explicit startDate/endDate are provided and
  // period === 'month', return both current month (up to now) and the
  // previous calendar month so the client can display side-by-side stats.

  if (!startDate && !endDate && period === "month") {
    const now = new Date();

    // Current month: from first day of current month until now
    const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentEnd = now;

    // Previous month: from first day of previous month until last day of previous month
    const lastStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    // The 0th day of current month is the last day of previous month
    const lastEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      0,
      23,
      59,
      59,
      999
    );

    const [currentStats, lastStats] = await Promise.all([
      ProviderBooking.getBookingStats(
        providerId,
        "month",
        currentStart.toISOString(),
        currentEnd.toISOString()
      ),
      ProviderBooking.getBookingStats(
        providerId,
        "month",
        lastStart.toISOString(),
        lastEnd.toISOString()
      ),
    ]);

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          { currentMonth: currentStats, lastMonth: lastStats },
          "Booking statistics retrieved successfully"
        )
      );
  }

  const stats = await ProviderBooking.getBookingStats(
    providerId,
    period,
    startDate,
    endDate
  );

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

  if (providerBooking.status !== "pending") {
    throw new apiError(400, "Only pending bookings can be accepted");
  }

  // Accept the provider booking
  await providerBooking.acceptBooking();

  // Update provider notes if provided
  if (providerNotes) {
    providerBooking.providerNotes = providerNotes;
    await providerBooking.save();
  }

  // Update the original booking status to 'accepted'
  await Booking.findByIdAndUpdate(bookingId, {
    status: "accepted",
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

  // Send OTP email to user
  // Prepare email data safely
  const userEmail = providerBooking.user?.email || null;
  const userFullname = providerBooking.user?.fullname || "";
  const providerFullname = providerBooking.provider?.fullname || "";
  const serviceName = providerBooking.service?.name || "";

  let emailSent = false;
  if (userEmail) {
    try {
      await EmailService.sendServiceOTPEmail(
        userEmail,
        providerBooking.serviceOTP.code,
        userFullname,
        providerFullname,
        serviceName
      );
      emailSent = true;
      console.log("✅ Service OTP email sent to user:", userEmail);
    } catch (emailError) {
      console.error("❌ Failed to send OTP email:", emailError);
      // Continue without failing the request
    }
  } else {
    console.error(
      "❌ Cannot send OTP email: user or user.email is missing for providerBooking",
      providerBooking._id
    );
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        expiresAt: providerBooking.serviceOTP.expiresAt,
        emailSent,
        userEmail,
      },
      emailSent
        ? "Service OTP generated and sent to user's email successfully"
        : "Service OTP generated but email was not sent (missing recipient or send failure)"
    )
  );
});

// Resend OTP for starting service
const resendServiceOTP = asyncHandler(async (req, res) => {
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

  // Check if OTP was previously generated
  if (!providerBooking.serviceOTP.code) {
    throw new apiError(
      400,
      "No OTP has been generated yet. Please generate OTP first."
    );
  }

  // Check if booking status allows resend
  if (!["pending", "accepted"].includes(providerBooking.status)) {
    throw new apiError(
      400,
      "Can only resend OTP for accepted or pending bookings"
    );
  }

  // Check if booking date is today or has passed
  const today = new Date();
  const bookingDate = new Date(providerBooking.bookingDate);
  today.setHours(0, 0, 0, 0);
  bookingDate.setHours(0, 0, 0, 0);

  if (bookingDate > today) {
    throw new apiError(400, "Cannot resend OTP before the booking date");
  }

  // Check if enough time has passed since last OTP generation/resend (prevent spam)
  const lastOTPTime = new Date(providerBooking.serviceOTP.generatedAt);
  const now = new Date();
  const timeDifference = (now - lastOTPTime) / (1000 * 60); // difference in minutes

  if (timeDifference < 2) {
    throw new apiError(
      400,
      `Please wait ${Math.ceil(2 - timeDifference)} more minute(s) before requesting a new OTP`
    );
  }

  // Generate new OTP
  await providerBooking.generateServiceOTP();

  // Send OTP email to user
  const userEmail = providerBooking.user?.email || null;
  const userFullname = providerBooking.user?.fullname || "";
  const providerFullname = providerBooking.provider?.fullname || "";
  const serviceName = providerBooking.service?.name || "";

  let emailSent = false;
  if (userEmail) {
    try {
      await EmailService.sendServiceOTPEmail(
        userEmail,
        providerBooking.serviceOTP.code,
        userFullname,
        providerFullname,
        serviceName
      );
      emailSent = true;
      console.log("✅ Service OTP resent to user:", userEmail);
    } catch (emailError) {
      console.error("❌ Failed to resend OTP email:", emailError);
      // Don't fail the request if email fails, just log the error
    }
  } else {
    console.error(
      "❌ Cannot resend OTP email: user or user.email is missing for providerBooking",
      providerBooking._id
    );
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        expiresAt: providerBooking.serviceOTP.expiresAt,
        emailSent,
        userEmail,
        resendCount: providerBooking.serviceOTP.resendCount || 1,
      },
      emailSent
        ? "Service OTP resent to user's email successfully"
        : "Service OTP generated but email was not sent (missing recipient or send failure)"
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

  if (!["accepted", "pending"].includes(providerBooking.status)) {
    throw new apiError(
      400,
      "Can only start service for accepted or pending bookings"
    );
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

  // Sync user completion status from the main booking to the provider booking
  providerBooking.userCompleted = booking.userCompleted;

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

// Get provider earnings summary
const getProviderEarnings = asyncHandler(async (req, res) => {
  const providerId = req.user._id;
  const { startDate, endDate, period = "all" } = req.query;

  let dateFilter = {};
  if (period !== "all") {
    const now = new Date();
    switch (period) {
      case "week":
        dateFilter.pointsTransferredAt = {
          $gte: new Date(now.setDate(now.getDate() - 7)),
        };
        break;
      case "month":
        dateFilter.pointsTransferredAt = {
          $gte: new Date(now.setMonth(now.getMonth() - 1)),
        };
        break;
      case "year":
        dateFilter.pointsTransferredAt = {
          $gte: new Date(now.setFullYear(now.getFullYear() - 1)),
        };
        break;
    }
  }

  if (startDate && endDate) {
    dateFilter.pointsTransferredAt = {
      $gte: new Date(startDate),
      $lte: new Date(endDate),
    };
  }

  try {
    // Get earnings summary
    const earningsSummary = await ProviderBooking.aggregate([
      {
        $match: {
          provider: providerId,
          pointsTransferred: true,
          ...dateFilter,
        },
      },
      {
        $group: {
          _id: null,
          totalEarnings: { $sum: "$providerEarnings" },
          totalBookingValue: { $sum: "$servicePointsPrice" },
          totalCommissionPaid: { $sum: "$platformCommission" },
          totalTransactions: { $sum: 1 },
          averageEarningsPerBooking: { $avg: "$providerEarnings" },
          averageCommissionRate: { $avg: "$commissionRate" },
        },
      },
    ]);

    // Get recent earning transactions
    const recentEarnings = await ProviderBooking.find({
      provider: providerId,
      pointsTransferred: true,
      ...dateFilter,
    })
      .populate("user", "fullName")
      .populate("service", "name")
      .sort({ pointsTransferredAt: -1 })
      .limit(10)
      .select(
        "servicePointsPrice platformCommission providerEarnings commissionRate pointsTransferredAt"
      );

    // Get commission breakdown by period
    const monthlyBreakdown = await ProviderBooking.aggregate([
      {
        $match: {
          provider: providerId,
          pointsTransferred: true,
          pointsTransferredAt: {
            $gte: new Date(new Date().setMonth(new Date().getMonth() - 12)),
          },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$pointsTransferredAt" },
            month: { $month: "$pointsTransferredAt" },
          },
          totalEarnings: { $sum: "$providerEarnings" },
          totalCommission: { $sum: "$platformCommission" },
          transactionCount: { $sum: 1 },
        },
      },
      {
        $sort: { "_id.year": -1, "_id.month": -1 },
      },
      { $limit: 12 },
    ]);

    const summary = earningsSummary[0] || {
      totalEarnings: 0,
      totalBookingValue: 0,
      totalCommissionPaid: 0,
      totalTransactions: 0,
      averageEarningsPerBooking: 0,
      averageCommissionRate: 0,
    };

    // Get provider info for membership status
    const { Provider } = await import("../users/schema/provider.model.js");
    const provider =
      await Provider.findById(providerId).select("isPremiumMember");

    const responseData = {
      summary: {
        totalEarnings: summary.totalEarnings,
        totalBookingValue: summary.totalBookingValue,
        totalCommissionPaid: summary.totalCommissionPaid,
        totalTransactions: summary.totalTransactions,
        averageEarningsPerBooking: Math.round(
          summary.averageEarningsPerBooking || 0
        ),
        currentCommissionRate: provider?.isPremiumMember ? "13%" : "15%",
        averageCommissionRate: `${(summary.averageCommissionRate * 100).toFixed(1)}%`,
        membershipType: provider?.isPremiumMember ? "Premium" : "Standard",
        commissionSavings: provider?.isPremiumMember
          ? Math.round(summary.totalBookingValue * 0.02) // 2% savings (15% - 13%)
          : 0,
      },
      recentEarnings: recentEarnings.map((earning) => ({
        id: earning._id,
        user: earning.user.fullName,
        service: earning.service.title,
        bookingValue: earning.servicePointsPrice,
        commission: earning.platformCommission,
        earnings: earning.providerEarnings,
        commissionRate: `${earning.commissionRate * 100}%`,
        earnedAt: earning.pointsTransferredAt,
      })),
      monthlyBreakdown: monthlyBreakdown.map((month) => ({
        period: `${month._id.year}-${month._id.month.toString().padStart(2, "0")}`,
        earnings: month.totalEarnings,
        commission: month.totalCommission,
        transactions: month.transactionCount,
      })),
    };

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          responseData,
          "Provider earnings retrieved successfully"
        )
      );
  } catch (error) {
    throw new apiError(500, `Failed to retrieve earnings: ${error.message}`);
  }
});

// ============================================
// REVISED OFFER SYSTEM
// ============================================

// Send revised offer to user
const sendRevisedOffer = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const providerId = req.user._id;
  const { availableOnClientTime, quoteDetails, newPrice, newDate } = req.body;

  // Validate required fields
  if (availableOnClientTime === undefined || !quoteDetails || !newPrice) {
    throw new apiError(
      400,
      "availableOnClientTime, quoteDetails, and newPrice are required"
    );
  }

  // If not available on client time, newDate is required
  if (!availableOnClientTime && !newDate) {
    throw new apiError(
      400,
      "newDate is required when not available on client time"
    );
  }

  // Find the provider booking
  const providerBooking = await ProviderBooking.findOne({
    bookingId,
    provider: providerId,
  })
    .populate("user", "fullname email")
    .populate("service", "name");

  if (!providerBooking) {
    throw new apiError(404, "Booking not found or you don't have access to it");
  }

  // Check if booking is in correct state for revising
  if (providerBooking.status !== "pending") {
    throw new apiError(400, "Can only revise offers for booking requests");
  }

  // Update the revised offer
  providerBooking.revisedOffer = {
    isActive: true,
    availableOnClientTime,
    quoteDetails: quoteDetails.trim(),
    newPrice,
    newDate: availableOnClientTime ? null : new Date(newDate),
    sentAt: new Date(),
    userResponse: "pending",
    respondedAt: null,
  };

  await providerBooking.save();

  // Create notification for user
  try {
    const NotificationService = await import(
      "../notifications/notification.service.js"
    );

    const notificationData = {
      title: "📝 Revised Offer Received",
      message: `${req.user.fullname} has sent a revised offer for "${providerBooking.service.name}". ${availableOnClientTime ? `New price: ${newPrice} points.` : `New date proposed: ${new Date(newDate).toLocaleDateString()} and price: ${newPrice} points. Go to Dashboard to review the offer.`}`,
      relatedData: {
        bookingId: providerBooking.bookingId,
        providerId: providerId,
        serviceId: providerBooking.service._id,
        newPrice,
        newDate: availableOnClientTime ? null : newDate,
      },
    };

    await NotificationService.default.createUserNotification(
      providerBooking.user._id,
      "booking_revised_offer",
      notificationData
    );
  } catch (error) {
    console.error("Failed to create revised offer notification:", error);
    // Don't fail the main operation if notification fails
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        revisedOffer: providerBooking.revisedOffer,
        message: `Revised offer sent to ${providerBooking.user.fullname}`,
      },
      "Revised offer sent successfully"
    )
  );
});

// Get revised offer for specific booking (user endpoint)
const getUserRevisedOffers = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const userId = req.user._id;

  // Find the specific booking with revised offer
  const providerBooking = await ProviderBooking.findOne({
    bookingId,
    user: userId,
    "revisedOffer.isActive": true,
  })
    .populate("provider", "fullname avatar")
    .populate("service", "name pointsPrice");

  if (!providerBooking) {
    throw new apiError(404, "Revised offer not found for this booking");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        bookingId: providerBooking.bookingId,
        provider: providerBooking.provider,
        service: providerBooking.service,
        originalDate: providerBooking.bookingDate,
        originalPrice: providerBooking.servicePointsPrice,
        revisedOffer: providerBooking.revisedOffer,
        location: providerBooking.location,
      },
      "Revised offer retrieved successfully"
    )
  );
});

// Accept or reject revised offer (user endpoint)
const respondToRevisedOffer = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const userId = req.user._id;
  const { response } = req.body; // "accepted" or "rejected"

  if (!response || !["accepted", "rejected"].includes(response)) {
    throw new apiError(400, "Response must be 'accepted' or 'rejected'");
  }

  // Find the provider booking
  const providerBooking = await ProviderBooking.findOne({
    bookingId,
    user: userId,
    "revisedOffer.isActive": true,
    "revisedOffer.userResponse": "pending",
  })
    .populate("provider", "fullname")
    .populate("service", "name");

  if (!providerBooking) {
    throw new apiError(404, "Revised offer not found or already responded to");
  }

  // Update the response
  providerBooking.revisedOffer.userResponse = response;
  providerBooking.revisedOffer.respondedAt = new Date();

  if (response === "accepted") {
    // Update the booking with revised offer price
    // Update servicePointsPrice (used for commission calculation)
    providerBooking.servicePointsPrice = providerBooking.revisedOffer.newPrice;

    // Update finalPrice (what user actually pays)
    providerBooking.appliedCoupon.finalPrice =
      providerBooking.revisedOffer.newPrice;

    // Update booking date if provider changed it
    if (!providerBooking.revisedOffer.availableOnClientTime) {
      providerBooking.bookingDate = providerBooking.revisedOffer.newDate;
    }

    // Also update the original booking record to keep it in sync
    const originalBooking = await Booking.findById(bookingId);
    if (originalBooking) {
      originalBooking.servicePointsPrice =
        providerBooking.revisedOffer.newPrice;
      originalBooking.appliedCoupon.finalPrice =
        providerBooking.revisedOffer.newPrice;

      if (!providerBooking.revisedOffer.availableOnClientTime) {
        originalBooking.bookingDate = providerBooking.revisedOffer.newDate;
      }

      await originalBooking.save();
    }

    console.log(`✅ Revised offer accepted:
      - Original price: ${providerBooking.servicePointsPrice} points
      - New price: ${providerBooking.revisedOffer.newPrice} points
      - Final price (user pays): ${providerBooking.appliedCoupon.finalPrice} points`);
  }

  // Deactivate the revised offer
  providerBooking.revisedOffer.isActive = false;

  await providerBooking.save();

  // Create notification for provider
  try {
    const NotificationService = await import(
      "../notifications/notification.service.js"
    );

    const notificationData = {
      title:
        response === "accepted"
          ? "✅ Revised Offer Accepted"
          : "❌ Revised Offer Rejected",
      message: `${req.user.fullname} has ${response} your revised offer for "${providerBooking.service.name}".`,
      relatedData: {
        bookingId: bookingId,
        userId: userId,
        serviceId: providerBooking.service._id,
        response: response,
      },
    };

    await NotificationService.default.createProviderNotification(
      providerBooking.provider._id,
      `booking_offer_${response}`,
      notificationData
    );
  } catch (error) {
    console.error("Failed to create offer response notification:", error);
    // Don't fail the main operation if notification fails
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        response,
        updatedBooking:
          response === "accepted"
            ? {
                bookingDate: providerBooking.bookingDate,
                finalPrice: providerBooking.appliedCoupon.finalPrice,
                servicePointsPrice: providerBooking.servicePointsPrice,
              }
            : null,
      },
      `Revised offer ${response} successfully`
    )
  );
});

export {
  acceptBooking,
  cancelBooking,
  completeService,
  generateServiceOTP,
  getBookingDetails,
  getBookingStats,
  getProviderBookings,
  getProviderEarnings,
  getUserRevisedOffers,
  markProviderCompleted,
  rejectBooking,
  resendServiceOTP,
  respondToRevisedOffer,
  sendRevisedOffer,
  startService,
};
