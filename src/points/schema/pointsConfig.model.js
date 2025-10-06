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
      default:
        pkg.bonusPoints = 0;
    }
  });
  next();
});

export const PointsConfig = mongoose.model("PointsConfig", pointsConfigSchema);
