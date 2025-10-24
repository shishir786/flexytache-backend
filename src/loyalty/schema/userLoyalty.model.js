import mongoose, { Schema } from "mongoose";

const userLoyaltySchema = new Schema(
  {
    // User reference (only users, not providers)
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },

    // Simple progress tracking (no tiers)
    totalBookingsCompleted: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Progress toward next coupon (resets after coupon generation)
    bookingsTowardNextCoupon: {
      type: Number,
      default: 0,
      min: 0,
    },

    // User premium status (affects booking requirements)
    isPremiumMember: {
      type: Boolean,
      default: false,
    },

    // Total coupons generated for this user
    totalCouponsGenerated: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Statistics
    totalPointsEarned: {
      type: Number,
      default: 0,
    },
    totalCouponsRedeemed: {
      type: Number,
      default: 0,
    },

    // Last coupon generation date
    lastCouponGeneratedAt: {
      type: Date,
      default: null,
    },

    // Status
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient queries
userLoyaltySchema.index({ userId: 1 }, { unique: true });
userLoyaltySchema.index({ bookingsTowardNextCoupon: 1 });
userLoyaltySchema.index({ isPremiumMember: 1 });
userLoyaltySchema.index({ totalBookingsCompleted: 1 });

// Instance methods
userLoyaltySchema.methods.updateProgress = async function (
  bookingsCompleted = 1
) {
  try {
    // Get loyalty configuration
    const { LoyaltyConfig } = await import("./loyaltyConfig.model.js");
    const config = await LoyaltyConfig.findOne({ isActive: true });

    if (!config) {
      throw new Error("Loyalty configuration not found");
    }

    // Update total bookings
    this.totalBookingsCompleted += bookingsCompleted;
    this.bookingsTowardNextCoupon += bookingsCompleted;

    // Check if user qualifies for coupon
    const requiredBookings = this.isPremiumMember
      ? config.bookingRequirements.premiumMembers
      : config.bookingRequirements.nonPremiumMembers;

    let couponGenerated = false;
    if (this.bookingsTowardNextCoupon >= requiredBookings) {
      // User qualifies for a coupon
      couponGenerated = true;
      this.totalCouponsGenerated += 1;
      this.lastCouponGeneratedAt = new Date();

      // Reset counter for next coupon cycle
      this.bookingsTowardNextCoupon = 0;
    }

    await this.save();

    return {
      couponGenerated,
      totalBookings: this.totalBookingsCompleted,
      bookingsTowardNext: this.bookingsTowardNextCoupon,
      requiredBookings,
      progressPercentage: Math.round(
        (this.bookingsTowardNextCoupon / requiredBookings) * 100
      ),
    };
  } catch (error) {
    throw new Error(`Failed to update loyalty progress: ${error.message}`);
  }
};

userLoyaltySchema.methods.getProgressInfo = async function () {
  try {
    const { LoyaltyConfig } = await import("./loyaltyConfig.model.js");
    const config = await LoyaltyConfig.findOne({ isActive: true });

    if (!config) return null;

    const requiredBookings = this.isPremiumMember
      ? config.bookingRequirements.premiumMembers
      : config.bookingRequirements.nonPremiumMembers;

    return {
      totalBookingsCompleted: this.totalBookingsCompleted,
      bookingsTowardNextCoupon: this.bookingsTowardNextCoupon,
      requiredBookings,
      progressPercentage: Math.round(
        (this.bookingsTowardNextCoupon / requiredBookings) * 100
      ),
      isPremiumMember: this.isPremiumMember,
      discountPercentage: config.couponSettings.discountPercentage,
      couponExpiryDays: config.couponSettings.expirationDays,
    };
  } catch (error) {
    throw new Error(`Failed to get progress info: ${error.message}`);
  }
};

// Static methods
userLoyaltySchema.statics.findOrCreateUserLoyalty = async function (userId) {
  try {
    // Attempt to find existing loyalty record
    let loyalty = await this.findOne({ userId });

    // Determine current premium status from the User document
    let isPremiumMember = false;
    try {
      const { User } = await import("../../users/schema/user.model.js");
      const user = await User.findById(userId).select(
        "subscriptionDetails isPremiumMember"
      );
      // Support both a dedicated flag or subscriptionDetails.isActive
      isPremiumMember = !!(
        (user &&
          user.subscriptionDetails &&
          user.subscriptionDetails.isActive) ||
        (user && user.isPremiumMember)
      );
    } catch (err) {
      // If importing or lookup fails, default to false but don't block
      console.error("Failed to determine user premium status:", err.message);
      isPremiumMember = false;
    }

    if (!loyalty) {
      // Create a new loyalty record with the user's current premium status
      loyalty = new this({
        userId,
        totalBookingsCompleted: 0,
        bookingsTowardNextCoupon: 0,
        isPremiumMember: isPremiumMember,
        totalCouponsGenerated: 0,
        totalPointsEarned: 0,
        totalCouponsRedeemed: 0,
      });
      await loyalty.save();
    } else {
      // If record exists but premium flag is out-of-sync, update it
      if (loyalty.isPremiumMember !== isPremiumMember) {
        loyalty.isPremiumMember = isPremiumMember;
        await loyalty.save();
      }
    }

    return loyalty;
  } catch (error) {
    throw new Error(`Failed to find or create user loyalty: ${error.message}`);
  }
};

export const UserLoyalty = mongoose.model("UserLoyalty", userLoyaltySchema);
