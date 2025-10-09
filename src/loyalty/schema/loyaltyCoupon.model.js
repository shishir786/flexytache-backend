import mongoose, { Schema } from "mongoose";

const loyaltyCouponSchema = new Schema(
  {
    // Coupon identification
    couponCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },

    // User reference (User-only system)
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },

    // Premium member tracking
    isPremiumMember: {
      type: Boolean,
      default: false,
    },

    // Coupon details
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },

    // Discount details
    discountType: {
      type: String,
      enum: ["percentage", "fixed", "platform_fee"],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    maxDiscountAmount: {
      type: Number,
      default: null, // null means no limit
    },

    // Validity
    expiresAt: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },

    // Usage tracking
    isUsed: {
      type: Boolean,
      default: false,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    usedInBooking: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    // Activation tracking for next booking discount
    isActivated: {
      type: Boolean,
      default: false,
    },
    activatedAt: {
      type: Date,
      default: null,
    },
    activatedForBooking: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    // Point deduction tracking (user pays 90%, provider gets full amount)
    pointsDeductedFromUser: {
      type: Number,
      default: 0,
    },
    providerFullPaymentAmount: {
      type: Number,
      default: 0,
    },
    commissionRateApplied: {
      type: Number,
      default: 0,
    },

    // Source information
    generatedFrom: {
      tierId: {
        type: Number,
        required: true,
      },
      tierName: {
        type: String,
        required: true,
      },
      achievementDate: {
        type: Date,
        default: Date.now,
      },
    },

    // Terms and conditions
    terms: {
      minBookingAmount: {
        type: Number,
        default: 0,
      },
      applicableServices: {
        type: [String],
        default: [], // Empty means all services
      },
      maxUsageCount: {
        type: Number,
        default: 1,
      },
      currentUsageCount: {
        type: Number,
        default: 0,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
loyaltyCouponSchema.index({ userId: 1 });
loyaltyCouponSchema.index({ expiresAt: 1 });
loyaltyCouponSchema.index({ isActive: 1, isUsed: 1 });
loyaltyCouponSchema.index({ isPremiumMember: 1 });
loyaltyCouponSchema.index({ isActivated: 1 });

// Virtual for checking if coupon is valid
loyaltyCouponSchema.virtual("isValid").get(function () {
  return (
    this.isActive &&
    !this.isUsed &&
    this.expiresAt > new Date() &&
    this.terms.currentUsageCount < this.terms.maxUsageCount
  );
});

// Virtual for checking if coupon can be activated for next booking
loyaltyCouponSchema.virtual("canBeActivated").get(function () {
  return (
    this.isActive &&
    !this.isUsed &&
    !this.isActivated &&
    this.expiresAt > new Date()
  );
});

// Static method to generate coupon code
loyaltyCouponSchema.statics.generateCouponCode = function (tierId, userId) {
  const prefix = "LOYALTY";
  const tierCode = `T${tierId}`;
  const userCode = userId.toString().slice(-6).toUpperCase();
  const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase();

  return `${prefix}${tierCode}${userCode}${randomCode}`;
};

// Static method to create loyalty coupon for simplified user system
loyaltyCouponSchema.statics.createLoyaltyCoupon = async function (
  userId,
  isPremiumMember = false
) {
  try {
    // Get loyalty configuration
    const { LoyaltyConfig } = await import("./loyaltyConfig.model.js");
    const config = await LoyaltyConfig.findOne({ isActive: true });

    if (!config) {
      throw new Error("Loyalty configuration not found");
    }

    const couponCode = this.generateCouponCode(1, userId); // No tier ID needed

    const expiresAt = new Date();
    expiresAt.setDate(
      expiresAt.getDate() + config.couponSettings.expirationDays
    );

    // Use admin-configurable settings
    const title = config.couponSettings.title;
    const description = isPremiumMember
      ? `${config.couponSettings.description} (Premium member - earned after ${config.bookingRequirements.premiumMembers} bookings)`
      : `${config.couponSettings.description} (Earned after ${config.bookingRequirements.nonPremiumMembers} bookings)`;

    const coupon = new this({
      couponCode,
      userId,
      isPremiumMember,
      title,
      description,
      discountType: "percentage",
      discountValue: config.couponSettings.discountPercentage,
      expiresAt,
      generatedFrom: {
        tierId: 1, // Simplified - always tier 1
        tierName: "Loyalty Member",
        achievementDate: new Date(),
      },
      terms: {
        minBookingAmount: 0,
        applicableServices: [],
        maxUsageCount: 1,
        currentUsageCount: 0,
      },
    });

    await coupon.save();
    return coupon;
  } catch (error) {
    throw new Error(`Failed to create loyalty coupon: ${error.message}`);
  }
};

// Instance method to activate coupon for next booking
loyaltyCouponSchema.methods.activateForNextBooking = async function (
  bookingId
) {
  try {
    if (!this.canBeActivated) {
      throw new Error("Coupon cannot be activated");
    }

    this.isActivated = true;
    this.activatedAt = new Date();
    this.activatedForBooking = bookingId;

    await this.save();
    return this;
  } catch (error) {
    throw new Error(`Failed to activate coupon: ${error.message}`);
  }
};

// Instance method to redeem coupon with point deduction logic
loyaltyCouponSchema.methods.redeem = async function (
  bookingId,
  bookingAmount,
  pointsUsed
) {
  try {
    if (!this.isValid || !this.isActivated) {
      throw new Error("Coupon is not valid for redemption or not activated");
    }

    // Calculate the amounts for user loyalty system
    const discountAmount = this.calculateDiscount(bookingAmount);
    const userPayment = bookingAmount - discountAmount; // User pays 90% (with 10% discount)
    const providerFullAmount = bookingAmount; // Provider gets full amount

    // Determine commission rate based on premium status
    const commissionRate = this.isPremiumMember ? 13 : 15; // Premium: 13%, Non-premium: 15%

    this.isUsed = true;
    this.usedAt = new Date();
    this.usedInBooking = bookingId;
    this.terms.currentUsageCount += 1;
    this.pointsDeductedFromUser = pointsUsed;
    this.providerFullPaymentAmount = providerFullAmount;
    this.commissionRateApplied = commissionRate;

    await this.save();
    return {
      coupon: this,
      userPayment,
      providerFullAmount,
      discountAmount,
      commissionRate,
      pointsDeducted: pointsUsed,
    };
  } catch (error) {
    throw new Error(`Failed to redeem coupon: ${error.message}`);
  }
};

// Instance method to calculate discount amount
loyaltyCouponSchema.methods.calculateDiscount = function (
  bookingAmount,
  platformFee = 0
) {
  if (!this.isValid) return 0;

  let discountAmount = 0;

  switch (this.discountType) {
    case "percentage":
      discountAmount = (bookingAmount * this.discountValue) / 100;
      break;
    case "fixed":
      discountAmount = this.discountValue;
      break;
    case "platform_fee":
      discountAmount = (platformFee * this.discountValue) / 100;
      break;
  }

  // Apply max discount limit if set
  if (this.maxDiscountAmount && discountAmount > this.maxDiscountAmount) {
    discountAmount = this.maxDiscountAmount;
  }

  // Apply minimum booking amount check
  if (bookingAmount < this.terms.minBookingAmount) {
    return 0;
  }

  return Math.round(discountAmount * 100) / 100; // Round to 2 decimal places
};

export const LoyaltyCoupon = mongoose.model(
  "LoyaltyCoupon",
  loyaltyCouponSchema
);
