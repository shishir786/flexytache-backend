import { LoyaltyConfig } from "../loyalty/schema/loyaltyConfig.model.js";
import { LoyaltyCoupon } from "../loyalty/schema/loyaltyCoupon.model.js";
import { UserLoyalty } from "../loyalty/schema/userLoyalty.model.js";
import { ProviderBooking } from "../providerBookings/schema/providerBooking.model.js";
import { ProviderService } from "../providerServices/schema/providerService.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Booking } from "./schema/booking.model.js";

// Create a new booking
const createBooking = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { bookingDate, address, apartmentNumber, details, couponId } =
    req.body || {};

  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Validate required fields from the body
  if (!bookingDate || !address) {
    throw new apiError(400, "Missing required fields: bookingDate and address");
  }

  // Check if service exists
  const service = await ProviderService.findById(serviceId);
  if (!service) {
    throw new apiError(404, "Service not found");
  }

  // Check if user has enough points
  const user = await User.findById(userId);
  if (!user) {
    throw new apiError(404, "User not found");
  }

  if (!user.hasEnoughPoints(service.pointsPrice)) {
    throw new apiError(
      400,
      `Insufficient points. You need ${service.pointsPrice} points but have ${user.points} points`
    );
  }

  // Validate and apply coupon if provided
  let appliedCoupon = null;
  let finalPrice = service.pointsPrice;
  let discountAmount = 0;

  if (couponId) {
    // Validate coupon exists and belongs to user (no activation required)
    const coupon = await LoyaltyCoupon.findOne({
      _id: couponId,
      userId: userId,
      isUsed: false,
    });

    if (!coupon) {
      throw new apiError(404, "Coupon not found or already used");
    }

    // Check if coupon is expired
    if (coupon.expiresAt < new Date()) {
      throw new apiError(400, "Coupon has expired");
    }

    // Calculate discount
    discountAmount = coupon.calculateDiscount(service.pointsPrice);
    finalPrice = service.pointsPrice - discountAmount;
    appliedCoupon = coupon;

    console.log(
      `💰 Coupon applied: ${discountAmount} points discount. Final price: ${finalPrice}`
    );
  }

  // Check if user has enough points for final price (after discount)
  if (!user.hasEnoughPoints(finalPrice)) {
    throw new apiError(
      400,
      `Insufficient points. You need ${finalPrice} points but have ${user.points} points`
    );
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
  const locationData = {
    address: address.trim(),
    apartmentNumber: apartmentNumber?.trim() || "",
  };

  // Create the user booking
  const booking = await Booking.create({
    user: userId,
    service: serviceId,
    provider: providerId,
    bookingDate: requestedDate,
    location: locationData,
    details: details?.trim() || "",
    servicePointsPrice: service.pointsPrice, // Store original points price
    appliedCoupon: appliedCoupon
      ? {
          couponId: appliedCoupon._id,
          discountAmount: discountAmount,
          finalPrice: finalPrice,
        }
      : {
          couponId: null,
          discountAmount: 0,
          finalPrice: service.pointsPrice,
        },
    // Default values - can be updated later
    status: "pending",
  });

  // Add booking reference to user's bookings array
  await User.findByIdAndUpdate(
    userId,
    { $addToSet: { bookings: booking._id } }, // $addToSet prevents duplicates
    { new: true }
  );

  // Create corresponding provider booking entry
  const providerBooking = await ProviderBooking.create({
    bookingId: booking._id,
    provider: providerId,
    user: userId,
    service: serviceId,
    bookingDate: requestedDate,
    location: locationData,
    details: details?.trim() || "",
    servicePointsPrice: service.pointsPrice, // Store original points price
    appliedCoupon: appliedCoupon
      ? {
          couponId: appliedCoupon._id,
          discountAmount: discountAmount,
          finalPrice: finalPrice,
        }
      : {
          couponId: null,
          discountAmount: 0,
          finalPrice: service.pointsPrice,
        },
    status: "pending", // Provider needs to accept/reject
  });

  // Increment provider's totalBookings stat
  try {
    const { Provider } = await import("../users/schema/provider.model.js");
    await Provider.findByIdAndUpdate(providerId, {
      $inc: { "stats.totalBookings": 1 },
    });
  } catch (err) {
    console.error("Failed to increment provider totalBookings stat:", err);
    // non-fatal
  }

  // Mark coupon as used if applied
  if (appliedCoupon) {
    appliedCoupon.isUsed = true;
    appliedCoupon.usedAt = new Date();
    appliedCoupon.usedInBooking = booking._id;
    await appliedCoupon.save();

    console.log(
      `✅ Coupon ${appliedCoupon._id} marked as used for booking ${booking._id}`
    );
  }

  const populatedBooking = await Booking.findById(booking._id)
    .populate("user", "fullName email")
    .populate("service", "title category description")
    .populate("provider", "fullName email")
    .populate("providerBooking")
    .populate("appliedCoupon.couponId", "title discountValue");

  // Add coupon information to response
  const responseData = {
    ...populatedBooking.toObject(),
    couponApplied: appliedCoupon
      ? {
          id: appliedCoupon._id,
          title: appliedCoupon.title,
          discountValue: appliedCoupon.discountValue,
          discountAmount: discountAmount,
          originalPrice: service.pointsPrice,
          finalPrice: finalPrice,
        }
      : null,
  };

  return res
    .status(201)
    .json(
      new apiResponse(
        201,
        responseData,
        appliedCoupon
          ? `Booking created successfully with ${appliedCoupon.discountValue}% discount applied`
          : "Booking created successfully"
      )
    );
});

// Get all bookings for a user
const getUserBookings = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const { status, page = 1, limit = 10 } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  const pageNum = parseInt(page) || 1;
  const limitNum = parseInt(limit) || 10;

  const filter = { user: userId };
  if (status) {
    // Accept case-insensitive status (e.g. Completed, completed)
    const s = String(status).trim();
    // exact, case-insensitive match
    filter.status = {
      $regex: `^${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      $options: "i",
    };
  }

  const bookings = await Booking.find(filter)
    .populate("service", "name category duration")
    .populate("provider", "fullname email")
    .sort({ createdAt: -1 })
    .limit(limitNum)
    .skip((pageNum - 1) * limitNum);

  const total = await Booking.countDocuments(filter);
  // Also compute unfiltered total for this user so frontend can distinguish
  // between filtered and unfiltered counts (helps diagnose pagination mismatches)
  const totalAllForUser = await Booking.countDocuments({ user: userId });

  return res.status(200).json(
    new apiResponse(
      200,
      {
        bookings,
        pagination: {
          totalPages: Math.ceil(total / limitNum),
          currentPage: pageNum,
          pageSize: limitNum,
          returned: bookings.length,
          totalBookings: total,
          totalBookingsAll: totalAllForUser,
          totalPagesAll: Math.ceil(totalAllForUser / limitNum),
          hasNext: pageNum * limitNum < total,
          hasPrev: pageNum > 1,
        },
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
    .populate("service", "name category description duration")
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

  // Increment provider cancelledBookings stat
  try {
    const { Provider } = await import("../users/schema/provider.model.js");
    if (booking.provider) {
      await Provider.findByIdAndUpdate(booking.provider, {
        $inc: { "stats.cancelledBookings": 1 },
      });
      // Recalculate completion rate
      const prov = await Provider.findById(booking.provider);
      if (prov) await prov.updateCompletionRate();
    }
  } catch (err) {
    console.error("Failed to increment provider cancelledBookings stat:", err);
    // non-fatal
  }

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
    .populate("service", "name category duration")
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

// Mark booking as completed by user
const markBookingCompleted = asyncHandler(async (req, res) => {
  const { bookingId } = req.params;
  const userId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

  // Find the booking
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Check if user owns this booking
  if (booking.user.toString() !== userId.toString()) {
    throw new apiError(403, "Not authorized to complete this booking");
  }

  // Check if booking is in valid state to be completed
  if (!["in-progress", "completed"].includes(booking.status)) {
    throw new apiError(
      400,
      "Booking must be in-progress or completed to mark as completed"
    );
  }

  // Find corresponding provider booking
  const providerBooking = await ProviderBooking.findOne({
    bookingId: booking._id,
  });
  if (!providerBooking) {
    throw new apiError(404, "Provider booking not found");
  }

  // Mark user as completed in both booking records
  booking.userCompleted = true;
  booking.userCompletedAt = new Date();
  await booking.save();

  // Sync provider completion status from the main booking to the provider booking
  providerBooking.providerCompleted = booking.providerCompleted;

  // Use the provider booking method to check and transfer points
  await providerBooking.markUserCompleted();

  // Update loyalty progress when booking is completed
  let loyaltyUpdate = null;
  let newCoupon = null;
  try {
    // Get or create user loyalty record
    const userLoyalty = await UserLoyalty.findOrCreateUserLoyalty(userId);

    // Get user's premium status
    const user = await User.findById(userId);
    const isPremiumMember = user?.subscriptionDetails?.isActive || false;

    // Update premium status in loyalty record
    userLoyalty.isPremiumMember = isPremiumMember;

    // Update progress and check for coupon generation
    const updateResult = await userLoyalty.updateProgress(1);

    if (updateResult.couponGenerated) {
      // Generate coupon for completed cycle
      newCoupon = await LoyaltyCoupon.createLoyaltyCoupon(
        userId,
        isPremiumMember
      );

      // Create notification for new coupon earned
      try {
        // Get loyalty configuration to determine required bookings
        const { LoyaltyConfig } = await import(
          "../loyalty/schema/loyaltyConfig.model.js"
        );
        const loyaltyConfig = await LoyaltyConfig.findOne({ isActive: true });
        const requiredBookings = isPremiumMember
          ? loyaltyConfig?.bookingRequirements?.premiumMembers || 4
          : loyaltyConfig?.bookingRequirements?.nonPremiumMembers || 5;

        const NotificationService = await import(
          "../notifications/notification.service.js"
        );
        await NotificationService.default.createCouponEarnedNotification(
          userId,
          newCoupon,
          requiredBookings
        );
      } catch (error) {
        console.error(
          "Failed to create coupon earned notification from booking:",
          error
        );
        // Don't fail the main operation if notification fails
      }

      // Update coupon statistics
      userLoyalty.totalCouponsGenerated += 1;
      await userLoyalty.save();
    }

    // Award points for booking completion
    // No loyalty point rewards - only coupon generation

    loyaltyUpdate = {
      totalBookingsCompleted: userLoyalty.totalBookingsCompleted,
      bookingsTowardNextCoupon: updateResult.bookingsTowardNext,
      requiredBookings: updateResult.requiredBookings,
      progressPercentage: updateResult.progressPercentage,
      couponGenerated: updateResult.couponGenerated,
      newCoupon: newCoupon
        ? {
            code: newCoupon.couponCode,
            title: newCoupon.title,
            description: newCoupon.description,
            discountValue: newCoupon.discountValue,
            expiresAt: newCoupon.expiresAt,
          }
        : null,
    };
  } catch (error) {
    console.error("Error updating loyalty progress:", error);
    // Don't fail the booking completion if loyalty update fails
  }

  const response = {
    booking,
    pointsTransferred: providerBooking.pointsTransferred,
    loyaltyUpdate,
    message: providerBooking.pointsTransferred
      ? "Booking completed and points transferred!"
      : "Booking marked as completed. Waiting for provider confirmation.",
  };

  return res
    .status(200)
    .json(new apiResponse(200, response, "Booking marked as completed"));
});

// Sync existing completed bookings with loyalty system (one-time function)
const syncLoyaltyProgress = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  try {
    // First, fix the user's bookings array by adding all their bookings
    const allUserBookings = await Booking.find({ user: userId }).select("_id");
    const bookingIds = allUserBookings.map((b) => b._id);

    await User.findByIdAndUpdate(
      userId,
      { $addToSet: { bookings: { $each: bookingIds } } }, // Add all booking IDs to user's array
      { new: true }
    );

    // Count completed bookings for this user with more flexible criteria
    const completedBookingsCount = await Booking.countDocuments({
      user: userId,
      $or: [
        // Both user and system completed
        { userCompleted: true, status: "completed" },
        // User marked as completed (even if status is in-progress)
        { userCompleted: true, providerCompleted: true },
        // System marked as completed (even if user didn't explicitly mark)
        { status: "completed" },
        // Both user and provider completed
        { userCompleted: true, status: "in-progress", providerCompleted: true },
      ],
      status: { $ne: "cancelled" }, // Exclude cancelled bookings
    });

    if (completedBookingsCount === 0) {
      return res
        .status(200)
        .json(
          new apiResponse(
            200,
            { message: "No completed bookings found" },
            "Loyalty sync completed"
          )
        );
    }

    // Get or create user loyalty record
    const userLoyalty = await UserLoyalty.findOrCreateUserLoyalty(userId);

    // Get user's premium status
    const user = await User.findById(userId);
    const isPremiumMember = user?.subscriptionDetails?.isActive || false;

    // Update premium status
    userLoyalty.isPremiumMember = isPremiumMember;

    // Calculate how many bookings to add
    const bookingsToAdd =
      completedBookingsCount - userLoyalty.totalBookingsCompleted;

    if (bookingsToAdd <= 0) {
      return res.status(200).json(
        new apiResponse(
          200,
          {
            message: "Loyalty progress is already up to date",
            currentProgress: {
              totalBookingsCompleted: userLoyalty.totalBookingsCompleted,
              bookingsTowardNextCoupon: userLoyalty.bookingsTowardNextCoupon,
            },
          },
          "Loyalty sync completed"
        )
      );
    }

    // Update progress for all missing bookings
    const updateResult = await userLoyalty.updateProgress(bookingsToAdd);

    let newCoupons = [];
    if (updateResult.couponGenerated) {
      // Calculate how many coupons should be generated
      const config = await LoyaltyConfig.findOne({ isActive: true });
      const requiredBookings = isPremiumMember
        ? config.bookingRequirements.premiumMembers
        : config.bookingRequirements.nonPremiumMembers;

      const totalCouponsEarned = Math.floor(
        completedBookingsCount / requiredBookings
      );
      const couponsToGenerate =
        totalCouponsEarned - userLoyalty.totalCouponsGenerated;

      for (let i = 0; i < couponsToGenerate; i++) {
        const newCoupon = await LoyaltyCoupon.createLoyaltyCoupon(
          userId,
          isPremiumMember
        );
        newCoupons.push({
          code: newCoupon.couponCode,
          title: newCoupon.title,
          expiresAt: newCoupon.expiresAt,
        });
      }

      userLoyalty.totalCouponsGenerated += couponsToGenerate;
      await userLoyalty.save();
    }

    // No loyalty point rewards - only coupon generation

    return res.status(200).json(
      new apiResponse(
        200,
        {
          bookingsProcessed: bookingsToAdd,
          totalBookingsCompleted: userLoyalty.totalBookingsCompleted,
          bookingsTowardNextCoupon: userLoyalty.bookingsTowardNextCoupon,
          couponsGenerated: newCoupons,
          pointsAwarded: 0, // No loyalty points awarded
          message: `Successfully synced ${bookingsToAdd} completed bookings with loyalty system`,
        },
        "Loyalty progress synchronized successfully"
      )
    );
  } catch (error) {
    throw new apiError(
      500,
      `Failed to sync loyalty progress: ${error.message}`
    );
  }
});

// Debug endpoint to check booking status (temporary)
const debugBookingStatus = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  try {
    // Get all bookings for this user
    const allBookings = await Booking.find({ user: userId })
      .select("status userCompleted providerCompleted createdAt bookingDate")
      .sort({ createdAt: -1 });

    // Count different types
    const counts = {
      total: allBookings.length,
      userCompleted: allBookings.filter((b) => b.userCompleted).length,
      statusCompleted: allBookings.filter((b) => b.status === "completed")
        .length,
      bothCompleted: allBookings.filter(
        (b) => b.userCompleted && b.status === "completed"
      ).length,
      providerCompleted: allBookings.filter((b) => b.providerCompleted).length,
      cancelled: allBookings.filter((b) => b.status === "cancelled").length,
      loyaltyEligible: allBookings
        .filter(
          (b) =>
            (b.userCompleted && b.status === "completed") ||
            (b.userCompleted && b.providerCompleted) ||
            b.status === "completed" ||
            (b.userCompleted &&
              b.status === "in-progress" &&
              b.providerCompleted)
        )
        .filter((b) => b.status !== "cancelled").length,
    };

    // Get loyalty record
    const userLoyalty = await UserLoyalty.findOne({ user: userId });

    return res.status(200).json(
      new apiResponse(
        200,
        {
          bookingCounts: counts,
          loyaltyRecord: userLoyalty,
          recentBookings: allBookings.slice(0, 5).map((b) => ({
            id: b._id,
            status: b.status,
            userCompleted: b.userCompleted,
            providerCompleted: b.providerCompleted,
            createdAt: b.createdAt,
            bookingDate: b.bookingDate,
          })),
        },
        "Booking status debug info retrieved"
      )
    );
  } catch (error) {
    throw new apiError(500, `Failed to get debug info: ${error.message}`);
  }
});

export {
  addBookingRating,
  cancelBooking,
  createBooking,
  debugBookingStatus,
  getBookingById,
  getCancellationReasons,
  getProviderBookings,
  getUserBookings,
  markBookingCompleted,
  syncLoyaltyProgress,
  updateBookingStatus,
};
