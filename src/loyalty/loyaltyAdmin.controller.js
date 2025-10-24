import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { LoyaltyConfig } from "./schema/loyaltyConfig.model.js";

// Get current loyalty configuration (Admin only)
const getLoyaltyConfig = asyncHandler(async (req, res) => {
  // req.admin is provided by verifyAdminJWT in the main admin router
  const config = await LoyaltyConfig.findOne({ isActive: true }).populate(
    "lastUpdatedBy",
    "fullname email"
  );

  if (!config) {
    // Return default simplified config if none exists
    const defaultConfig = {
      programName: "User Loyalty Program",
      description: "Complete bookings to earn discount coupons",
      isActive: true,
      bookingRequirements: { premiumMembers: 4, nonPremiumMembers: 5 },
      couponSettings: {
        discountPercentage: 10,
        expirationDays: 7,
        title: "Loyalty Discount Coupon",
        description:
          "Congratulations! You've earned a discount for your loyalty!",
        maxActivePerUser: 5,
        autoGenerate: true,
      },
      commissionRates: { premiumMembers: 13, nonPremiumMembers: 15 },
    };

    return res
      .status(200)
      .json(new apiResponse(200, defaultConfig, "Default loyalty config"));
  }

  return res
    .status(200)
    .json(new apiResponse(200, config, "Loyalty configuration retrieved"));
});

// Update loyalty configuration (Admin only)
const updateLoyaltyConfig = asyncHandler(async (req, res) => {
  const adminId = req.admin?._id;

  const {
    programName,
    description,
    bookingRequirements,
    couponSettings,
    commissionRates,
  } = req.body;

  // Validate bookingRequirements
  if (bookingRequirements) {
    const { premiumMembers, nonPremiumMembers } = bookingRequirements;
    if (
      premiumMembers !== undefined &&
      (Number.isNaN(Number(premiumMembers)) || Number(premiumMembers) < 1)
    ) {
      throw new apiError(400, "premiumMembers must be a positive integer");
    }
    if (
      nonPremiumMembers !== undefined &&
      (Number.isNaN(Number(nonPremiumMembers)) || Number(nonPremiumMembers) < 1)
    ) {
      throw new apiError(400, "nonPremiumMembers must be a positive integer");
    }
  }

  // Validate couponSettings
  if (couponSettings) {
    const { discountPercentage, expirationDays, maxActivePerUser } =
      couponSettings;
    if (
      discountPercentage !== undefined &&
      (Number.isNaN(Number(discountPercentage)) ||
        Number(discountPercentage) < 0)
    ) {
      throw new apiError(
        400,
        "discountPercentage must be a non-negative number"
      );
    }
    if (
      expirationDays !== undefined &&
      (Number.isNaN(Number(expirationDays)) || Number(expirationDays) < 1)
    ) {
      throw new apiError(400, "expirationDays must be at least 1 day");
    }
    if (
      maxActivePerUser !== undefined &&
      (Number.isNaN(Number(maxActivePerUser)) || Number(maxActivePerUser) < 1)
    ) {
      throw new apiError(400, "maxActivePerUser must be at least 1");
    }
  }

  // Validate commissionRates
  if (commissionRates) {
    const { premiumMembers, nonPremiumMembers } = commissionRates;
    if (
      premiumMembers !== undefined &&
      (Number.isNaN(Number(premiumMembers)) || Number(premiumMembers) < 0)
    ) {
      throw new apiError(
        400,
        "commissionRates.premiumMembers must be a non-negative number"
      );
    }
    if (
      nonPremiumMembers !== undefined &&
      (Number.isNaN(Number(nonPremiumMembers)) || Number(nonPremiumMembers) < 0)
    ) {
      throw new apiError(
        400,
        "commissionRates.nonPremiumMembers must be a non-negative number"
      );
    }
  }

  // Deactivate current active loyalty configs
  await LoyaltyConfig.updateMany({ isActive: true }, { isActive: false });

  // Build new config payload
  const newConfigPayload = {
    programName: programName || "User Loyalty Program",
    description: description || "Complete bookings to earn discount coupons",
    isActive: true,
    bookingRequirements: bookingRequirements || {
      premiumMembers: 4,
      nonPremiumMembers: 5,
    },
    couponSettings: couponSettings || {
      discountPercentage: 10,
      expirationDays: 7,
      title: "Loyalty Discount Coupon",
      description:
        "Congratulations! You've earned a discount for your loyalty!",
      maxActivePerUser: 5,
      autoGenerate: true,
    },
    commissionRates: commissionRates || {
      premiumMembers: 13,
      nonPremiumMembers: 15,
    },
    lastUpdatedBy: adminId,
  };

  const newConfig = await LoyaltyConfig.create(newConfigPayload);
  await newConfig.populate("lastUpdatedBy", "fullname email");

  return res
    .status(200)
    .json(new apiResponse(200, newConfig, "Loyalty configuration updated"));
});

export { getLoyaltyConfig, updateLoyaltyConfig };
