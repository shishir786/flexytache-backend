import mongoose, { Schema } from "mongoose";

const pointsConfigSchema = new Schema(
  {
    // Currency and conversion rate configuration
    currency: {
      type: String,
      required: true,
      default: "EUR",
      enum: ["USD", "EUR", "GBP", "CAD"],
    },
    // Conversion rate: how many Euros for 1 Point (e.g., 1 => 1€ per point)
    pointToEuroRate: {
      type: Number,
      required: true,
      min: 0,
      default: 1,
    },

    // Point packages configuration
    packages: [
      {
        id: {
          type: Number,
          required: true,
        },
        points: {
          type: Number,
          required: true,
          min: 1,
        },
        cost: {
          type: Number,
          required: true,
          min: 0.01,
        },
        // Absolute bonus points to give when the package is purchased
        bonusPoints: {
          type: Number,
          default: 0,
          min: 0,
        },
        popular: {
          type: Boolean,
          default: false,
        },
      },
    ],

    // Manual adjustment settings (disabled by default)
    allowManualAdjustments: {
      type: Boolean,
      default: false,
    },
    adjustmentReasons: {
      type: [String],
      default: [],
    },

    // Metadata
    lastUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure only one active configuration exists
pointsConfigSchema.index(
  { isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

// No pre-save percent-based bonus calculation: admin provides absolute bonusPoints per package

export const PointsConfig = mongoose.model("PointsConfig", pointsConfigSchema);

// Static method to initialize default configuration
PointsConfig.initializeDefaultConfiguration = async function () {
  try {
    const existingConfig = await this.findOne({ isActive: true });
    if (existingConfig) {
      console.log("✅ Points configuration already exists");
      return existingConfig;
    }

    // Create default configuration automatically - 1 Point = 1 €, no platform deduction
    const defaultConfig = new this({
      pointToEuroRate: 1, // 1 point = €1
      currency: "EUR",
      packages: [
        { id: 1, points: 5, cost: 5, bonusPoints: 0, popular: false },
        { id: 2, points: 10, cost: 10, bonusPoints: 0, popular: false },
        { id: 3, points: 50, cost: 50, bonusPoints: 0, popular: false },
        { id: 4, points: 250, cost: 250, bonusPoints: 5, popular: true },
        { id: 5, points: 500, cost: 500, bonusPoints: 15, popular: false },
      ],
      allowManualAdjustments: false,
      adjustmentReasons: [],
      lastUpdatedBy: new mongoose.Types.ObjectId(), // System-generated ID for automatic initialization
      isActive: true,
    });

    await defaultConfig.save();
    console.log("✅ Default points configuration created automatically");
    console.log("   📊 Initial pricing: 1 Point = 1 €");
    console.log(
      "   📦 5 packages available (5, 10, 50, 250+5 bonus, 500+15 bonus)"
    );
    console.log("   🔧 Admin can now modify pricing as needed");
    return defaultConfig;
  } catch (error) {
    console.error("❌ Error initializing points configuration:", error);
    throw error;
  }
};
