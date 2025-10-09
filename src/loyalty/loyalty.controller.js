import NotificationService from "../notifications/notification.service.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { LoyaltyConfig } from "./schema/loyaltyConfig.model.js";
import { LoyaltyCoupon } from "./schema/loyaltyCoupon.model.js";
import { UserLoyalty } from "./schema/userLoyalty.model.js";

// Get user's loyalty program progress (Simplified - No Tiers)
const getLoyaltyProgress = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Find or create user loyalty record
  const userLoyalty = await UserLoyalty.findOrCreateUserLoyalty(userId);

  // Get progress information
  const progressInfo = await userLoyalty.getProgressInfo();

  // Get active coupons
  const activeCoupons = await LoyaltyCoupon.find({
    userId,
    isActive: true,
    isUsed: false,
    expiresAt: { $gt: new Date() },
  }).sort({ expiresAt: 1 });

  return res.status(200).json(
    new apiResponse(
      200,
      {
        progress: {
          totalBookingsCompleted: userLoyalty.totalBookingsCompleted,
          bookingsTowardNextCoupon: userLoyalty.bookingsTowardNextCoupon,
          requiredBookings: progressInfo.requiredBookings,
          progressPercentage: progressInfo.progressPercentage,
          isPremiumMember: userLoyalty.isPremiumMember,
          discountPercentage: progressInfo.discountPercentage,
          couponExpiryDays: progressInfo.couponExpiryDays,
        },
        activeCoupons: activeCoupons.map((coupon) => ({
          id: coupon._id,
          code: coupon.couponCode,
          title: coupon.title,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          expiresAt: coupon.expiresAt,
          isActivated: coupon.isActivated,
          canBeActivated: coupon.canBeActivated,
          daysRemaining: Math.ceil(
            (coupon.expiresAt - new Date()) / (1000 * 60 * 60 * 24)
          ),
        })),
        statistics: {
          totalPointsEarned: userLoyalty.totalPointsEarned,
          totalCouponsGenerated: userLoyalty.totalCouponsGenerated,
          totalCouponsRedeemed: userLoyalty.totalCouponsRedeemed,
        },
      },
      "User loyalty progress retrieved successfully"
    )
  );
});

// Get loyalty program configuration (public) - Simplified
const getLoyaltyProgramInfo = asyncHandler(async (req, res) => {
  const config = await LoyaltyConfig.findOne({ isActive: true });

  if (!config) {
    throw new apiError(404, "Loyalty program configuration not found");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        programName: config.programName,
        description: config.description,
        isActive: config.isActive,
        requirements: {
          premiumMembers: config.bookingRequirements.premiumMembers,
          nonPremiumMembers: config.bookingRequirements.nonPremiumMembers,
        },
        couponDetails: {
          discountPercentage: config.couponSettings.discountPercentage,
          expirationDays: config.couponSettings.expirationDays,
          title: config.couponSettings.title,
          description: config.couponSettings.description,
        },
        pointRewards: config.pointRewards,
        commissionRates: config.commissionRates,
      },
      "Loyalty program information retrieved successfully"
    )
  );
});

// Update booking completion for simplified user loyalty
const updateBookingCompletion = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const userId = req.user?._id;

  if (!bookingId) {
    throw new apiError(400, "Booking ID is required");
  }

  try {
    // Get or create user loyalty record
    const userLoyalty = await UserLoyalty.findOrCreateUserLoyalty(userId);

    // Check user's premium status
    const user = await User.findById(userId);
    const isPremiumMember = user?.subscriptionDetails?.isActive || false;

    // Update premium status in loyalty record
    userLoyalty.isPremiumMember = isPremiumMember;

    // Update progress and check for coupon generation
    const updateResult = await userLoyalty.updateProgress(1);

    let newCoupon = null;
    if (updateResult.couponGenerated) {
      // Generate coupon for completed cycle
      newCoupon = await LoyaltyCoupon.createLoyaltyCoupon(
        userId,
        isPremiumMember
      );

      // Create notification for new coupon earned
      try {
        await NotificationService.createCouponEarnedNotification(
          userId,
          newCoupon
        );
      } catch (error) {
        console.error("Failed to create coupon earned notification:", error);
        // Don't fail the main operation if notification fails
      }

      // Update coupon statistics
      userLoyalty.totalCouponsGenerated += 1;
      await userLoyalty.save();
    }

    // Award points for booking completion
    const config = await LoyaltyConfig.findOne({ isActive: true });
    const pointsEarned = config?.pointRewards?.bookingCompletion || 10;

    // Add points to user
    if (user) {
      await user.addPoints(pointsEarned);
      userLoyalty.totalPointsEarned += pointsEarned;
      await userLoyalty.save();
    }

    return res.status(200).json(
      new apiResponse(
        200,
        {
          totalBookingsCompleted: userLoyalty.totalBookingsCompleted,
          bookingsTowardNextCoupon: updateResult.bookingsTowardNext,
          requiredBookings: updateResult.requiredBookings,
          progressPercentage: updateResult.progressPercentage,
          isPremiumMember: userLoyalty.isPremiumMember,
          couponGeneration: {
            couponGenerated: updateResult.couponGenerated,
            counterReset: updateResult.couponGenerated,
          },
          pointsEarned,
          newCoupon: newCoupon
            ? {
                code: newCoupon.couponCode,
                title: newCoupon.title,
                description: newCoupon.description,
                discountValue: newCoupon.discountValue,
                expiresAt: newCoupon.expiresAt,
                canBeActivated: newCoupon.canBeActivated,
              }
            : null,
        },
        updateResult.couponGenerated
          ? `Congratulations! You've earned a discount coupon and ${pointsEarned} points! Your booking counter has reset.`
          : `Booking completed! You earned ${pointsEarned} points. ${updateResult.requiredBookings - updateResult.bookingsTowardNext} more bookings until your next coupon.`
      )
    );
  } catch (error) {
    throw new apiError(
      500,
      `Failed to update booking completion: ${error.message}`
    );
  }
});

// Activate coupon for next booking (simplified - no booking ID needed)
const activateCouponForNextBooking = asyncHandler(async (req, res) => {
  const { couponId } = req.body;
  const userId = req.user?._id;

  if (!couponId) {
    throw new apiError(400, "Coupon ID is required");
  }

  try {
    // Find the coupon by ID and ensure it belongs to the user
    const coupon = await LoyaltyCoupon.findOne({
      _id: couponId,
      userId,
    });

    if (!coupon) {
      throw new apiError(404, "Coupon not found or doesn't belong to you");
    }

    if (!coupon.canBeActivated) {
      throw new apiError(
        400,
        "Coupon cannot be activated (already used, expired, or already activated)"
      );
    }

    // Check if user already has an active coupon
    const existingActiveCoupon = await LoyaltyCoupon.findOne({
      userId,
      isActivated: true,
      isUsed: false,
      expiresAt: { $gt: new Date() },
    });

    if (
      existingActiveCoupon &&
      existingActiveCoupon._id.toString() !== couponId
    ) {
      throw new apiError(
        400,
        "You already have an active coupon. Use it first or wait for it to expire."
      );
    }

    // Activate the coupon for the next booking (no specific booking needed)
    coupon.isActivated = true;
    coupon.activatedAt = new Date();
    // Remove the specific booking reference - it will apply to ANY next booking
    coupon.activatedForBooking = null;
    await coupon.save();

    return res.status(200).json(
      new apiResponse(
        200,
        {
          couponId: coupon._id,
          couponCode: coupon.couponCode,
          title: coupon.title,
          description: coupon.description,
          discountValue: coupon.discountValue,
          activatedAt: coupon.activatedAt,
          message: `Coupon activated! You'll get ${coupon.discountValue}% discount on your next booking.`,
        },
        "Coupon activated successfully - will apply to your next booking"
      )
    );
  } catch (error) {
    throw new apiError(500, `Failed to activate coupon: ${error.message}`);
  }
});

// Redeem loyalty coupon
// Redeem loyalty coupon with point deduction logic
const redeemCoupon = asyncHandler(async (req, res) => {
  const { couponCode, bookingId, bookingAmount, pointsToUse } = req.body;
  const userId = req.user?._id;

  if (!couponCode || !bookingId || !bookingAmount) {
    throw new apiError(
      400,
      "Coupon code, booking ID, and booking amount are required"
    );
  }

  try {
    // Find the coupon
    const coupon = await LoyaltyCoupon.findOne({
      couponCode: couponCode.toUpperCase(),
      userId,
    });

    if (!coupon) {
      throw new apiError(404, "Coupon not found or doesn't belong to you");
    }

    if (!coupon.isValid || !coupon.isActivated) {
      throw new apiError(
        400,
        "Coupon is not valid for redemption or not activated"
      );
    }

    // Redeem the coupon with payment logic
    const redemptionResult = await coupon.redeem(
      bookingId,
      bookingAmount,
      pointsToUse || 0
    );

    // Update user loyalty statistics
    const userLoyalty = await UserLoyalty.findOne({ userId });

    if (userLoyalty) {
      userLoyalty.totalCouponsRedeemed += 1;
      await userLoyalty.save();
    }

    return res.status(200).json(
      new apiResponse(
        200,
        {
          couponCode: redemptionResult.coupon.couponCode,
          discountType: redemptionResult.coupon.discountType,
          discountValue: redemptionResult.coupon.discountValue,
          redeemedAt: redemptionResult.coupon.usedAt,
          bookingId: redemptionResult.coupon.usedInBooking,
          paymentBreakdown: {
            originalAmount: bookingAmount,
            discountAmount: redemptionResult.discountAmount,
            userPayment: redemptionResult.userPayment, // User pays 90%
            providerFullPayment: redemptionResult.providerFullAmount, // Provider gets 100%
            commissionRate: redemptionResult.commissionRate,
            pointsDeducted: redemptionResult.pointsDeducted,
          },
        },
        "Coupon redeemed successfully! User pays 90%, provider receives full amount."
      )
    );
  } catch (error) {
    throw new apiError(500, `Failed to redeem coupon: ${error.message}`);
  }
});

// Validate coupon for booking (User-only system)
const validateCoupon = asyncHandler(async (req, res) => {
  const { couponCode, bookingAmount, platformFee = 0 } = req.body;
  const userId = req.user?._id;

  if (!couponCode) {
    throw new apiError(400, "Coupon code is required");
  }

  try {
    const coupon = await LoyaltyCoupon.findOne({
      couponCode: couponCode.toUpperCase(),
      userId,
    });

    if (!coupon) {
      throw new apiError(404, "Coupon not found or doesn't belong to you");
    }

    if (!coupon.isValid) {
      throw new apiError(400, "Coupon is not valid or has expired");
    }

    if (!coupon.isActivated) {
      throw new apiError(400, "Coupon must be activated before use");
    }

    // Calculate discount amount (10% discount for user loyalty)
    const discountAmount = coupon.calculateDiscount(
      bookingAmount || 0,
      platformFee
    );

    return res.status(200).json(
      new apiResponse(
        200,
        {
          isValid: true,
          coupon: {
            code: coupon.couponCode,
            title: coupon.title,
            description: coupon.description,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            expiresAt: coupon.expiresAt,
            isActivated: coupon.isActivated,
            isPremiumMember: coupon.isPremiumMember,
          },
          discount: {
            amount: discountAmount,
            currency: "EUR",
            applicableAmount: bookingAmount || 0,
            userPayment: (bookingAmount || 0) - discountAmount,
            providerFullPayment: bookingAmount || 0,
            commissionRate: coupon.isPremiumMember ? 13 : 15,
          },
          terms: coupon.terms,
        },
        "Coupon is valid and activated"
      )
    );
  } catch (error) {
    throw new apiError(500, `Failed to validate coupon: ${error.message}`);
  }
});

// Get user's coupon history (User-only system)
const getCouponHistory = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const { page = 1, limit = 10, status = "all" } = req.query;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  // Build query based on status filter (User-only system)
  let query = { userId };

  if (status === "active") {
    query.isActive = true;
    query.isUsed = false;
    query.expiresAt = { $gt: new Date() };
  } else if (status === "activated") {
    query.isActivated = true;
    query.isUsed = false;
  } else if (status === "used") {
    query.isUsed = true;
  } else if (status === "expired") {
    query.isActive = true;
    query.isUsed = false;
    query.expiresAt = { $lte: new Date() };
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [coupons, total] = await Promise.all([
    LoyaltyCoupon.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate("usedInBooking", "status location.address servicePointsPrice")
      .populate(
        "activatedForBooking",
        "status location.address servicePointsPrice"
      ),
    LoyaltyCoupon.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / parseInt(limit));

  return res.status(200).json(
    new apiResponse(
      200,
      {
        coupons: coupons.map((coupon) => ({
          id: coupon._id,
          code: coupon.couponCode,
          title: coupon.title,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          isUsed: coupon.isUsed,
          isActivated: coupon.isActivated,
          usedAt: coupon.usedAt,
          activatedAt: coupon.activatedAt,
          expiresAt: coupon.expiresAt,
          isExpired: coupon.expiresAt <= new Date(),
          isPremiumMember: coupon.isPremiumMember,
          generatedFrom: coupon.generatedFrom,
          usedInBooking: coupon.usedInBooking,
          activatedForBooking: coupon.activatedForBooking,
          paymentDetails: {
            pointsDeductedFromUser: coupon.pointsDeductedFromUser,
            providerFullPaymentAmount: coupon.providerFullPaymentAmount,
            commissionRateApplied: coupon.commissionRateApplied,
          },
          createdAt: coupon.createdAt,
        })),
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalCoupons: total,
          hasNextPage: parseInt(page) < totalPages,
          hasPrevPage: parseInt(page) > 1,
        },
      },
      "User coupon history retrieved successfully"
    )
  );
});

export {
  activateCouponForNextBooking,
  getCouponHistory,
  getLoyaltyProgramInfo,
  getLoyaltyProgress,
  redeemCoupon,
  updateBookingCompletion,
  validateCoupon,
};
