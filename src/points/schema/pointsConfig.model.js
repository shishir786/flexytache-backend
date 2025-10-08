import mongoose, { Schema } from "mongoose";

const pointsConfigSchema = new Schema(
  {
    // Conversion rate configuration
    costPerPoint: {
      type: Number,
      required: true,
      min: 0.01,
      default: 0.1, // €0.10 per point
    },
    currency: {
      type: String,
      required: true,
      default: "EUR",
      enum: ["USD", "EUR", "GBP", "CAD"],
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
        bonusLogic: {
          type: String,
          enum: [
            "No bonus",
            "+5% extra",
            "+10% extra",
            "+15% extra",
            "+20% extra",
            "+25% extra",
            "+5 bonus points",
            "+15 bonus points",
          ],
          default: "No bonus",
        },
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

    // Manual adjustment settings
    allowManualAdjustments: {
      type: Boolean,
      default: true,
    },
    adjustmentReasons: [
      {
        type: String,
        default: [
          "Referral",
          "Bonus",
          "Refund",
          "Promotion",
          "Customer Service",
        ],
      },
    ],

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

// Pre-save middleware to calculate bonus points
pointsConfigSchema.pre("save", function (next) {
  this.packages.forEach((pkg) => {
    switch (pkg.bonusLogic) {
      case "+5% extra":
        pkg.bonusPoints = Math.floor(pkg.points * 0.05);
        break;
      case "+10% extra":
        pkg.bonusPoints = Math.floor(pkg.points * 0.1);
        break;
      case "+15% extra":
        pkg.bonusPoints = Math.floor(pkg.points * 0.15);
        break;
      case "+20% extra":
        pkg.bonusPoints = Math.floor(pkg.points * 0.2);
        break;
      case "+25% extra":
        pkg.bonusPoints = Math.floor(pkg.points * 0.25);
        break;
      case "+5 bonus points":
        pkg.bonusPoints = 5;
        break;
      case "+15 bonus points":
        pkg.bonusPoints = 15;
        break;
      default:
        pkg.bonusPoints = 0;
    }
  });
  next();
});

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
      costPerPoint: 1, // 1 point = €1
      currency: "EUR",
      packages: [
        {
          id: 1,
          points: 5,
          cost: 5,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 2,
          points: 10,
          cost: 10,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 3,
          points: 50,
          cost: 50,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 4,
          points: 250,
          cost: 250,
          bonusLogic: "+5 bonus points",
          bonusPoints: 5,
          popular: true,
        },
        {
          id: 5,
          points: 500,
          cost: 500,
          bonusLogic: "+15 bonus points",
          bonusPoints: 15,
          popular: false,
        },
      ],
      allowManualAdjustments: true,
      adjustmentReasons: [
        "Referral",
        "Bonus",
        "Refund",
        "Promotion",
        "Customer Service",
      ],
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
