import mongoose, { Schema } from "mongoose";

const loyaltyConfigSchema = new Schema(
  {
    // Program settings
    programName: {
      type: String,
      default: "User Loyalty Program",
      required: true,
    },
    description: {
      type: String,
      default: "Complete bookings to earn discount coupons",
    },
    isActive: {
      type: Boolean,
      default: true,
    },

    // Admin-configurable booking requirements
    bookingRequirements: {
      premiumMembers: {
        type: Number,
        default: 4,
        min: 1,
        max: 20,
      },
      nonPremiumMembers: {
        type: Number,
        default: 5,
        min: 1,
        max: 20,
      },
    },

    // Coupon configuration (admin-configurable)
    couponSettings: {
      discountPercentage: {
        type: Number,
        default: 10,
        min: 1,
        max: 50,
      },
      expirationDays: {
        type: Number,
        default: 7,
        min: 1,
        max: 365,
      },
      title: {
        type: String,
        default: "Loyalty Discount Coupon",
      },
      description: {
        type: String,
        default: "Congratulations! You've earned a discount for your loyalty!",
      },
      maxActivePerUser: {
        type: Number,
        default: 5,
        min: 1,
      },
      autoGenerate: {
        type: Boolean,
        default: true,
      },
    },

    // Point rewards for different actions (users only)
    pointRewards: {
      bookingCompletion: {
        type: Number,
        default: 10,
      },
      firstBooking: {
        type: Number,
        default: 50,
      },
      referral: {
        type: Number,
        default: 100,
      },
    },

    // Commission settings for different member types
    commissionRates: {
      premiumMembers: {
        type: Number,
        default: 13, // 13% for premium members
        min: 0,
        max: 100,
      },
      nonPremiumMembers: {
        type: Number,
        default: 15, // 15% for non-premium members
        min: 0,
        max: 100,
      },
    },

    // Metadata
    lastUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
    },
  },
  {
    timestamps: true,
  }
);

// Ensure only one active configuration exists
loyaltyConfigSchema.index(
  { isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

// Static method to initialize default configuration
loyaltyConfigSchema.statics.initializeDefaultConfiguration = async function () {
  try {
    const existingConfig = await this.findOne({ isActive: true });
    if (existingConfig) {
      console.log("✅ Loyalty program configuration already exists");
      return existingConfig;
    }

    // Create default simplified loyalty configuration
    const defaultConfig = new this({
      programName: "User Loyalty Program",
      description: "Complete bookings to earn discount coupons",
      isActive: true,
      bookingRequirements: {
        premiumMembers: 4, // Premium members need 4 bookings
        nonPremiumMembers: 5, // Non-premium members need 5 bookings
      },
      couponSettings: {
        discountPercentage: 10,
        expirationDays: 7,
        title: "Loyalty Discount Coupon",
        description:
          "Congratulations! You've earned a 10% discount for your loyalty!",
        maxActivePerUser: 5,
        autoGenerate: true,
      },
      pointRewards: {
        bookingCompletion: 10,
        firstBooking: 50,
        referral: 100,
      },
      commissionRates: {
        premiumMembers: 13,
        nonPremiumMembers: 15,
      },
      lastUpdatedBy: new mongoose.Types.ObjectId(), // System-generated
    });

    await defaultConfig.save();
    console.log("✅ Default simplified loyalty configuration created");
    console.log("   📊 Premium members: 4 bookings for discount coupon");
    console.log("   📊 Non-premium members: 5 bookings for discount coupon");
    console.log("   🎫 10% discount, 7-day expiry (admin configurable)");
    console.log("   🔄 Booking counter resets after coupon generation");
    console.log("   💰 Commission: 13% premium, 15% non-premium");
    return defaultConfig;
  } catch (error) {
    console.error("❌ Error initializing loyalty configuration:", error);
    throw error;
  }
};

export const LoyaltyConfig = mongoose.model(
  "LoyaltyConfig",
  loyaltyConfigSchema
);
