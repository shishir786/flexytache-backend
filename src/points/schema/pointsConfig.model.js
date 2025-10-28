import mongoose, { Schema } from "mongoose";

const pointsConfigSchema = new Schema(
  {
    currency: {
      type: String,
      required: true,
      default: "EUR",
      enum: ["USD", "EUR", "GBP", "CAD"],
    },
    pointToEuroRate: {
      type: Number,
      required: true,
      min: 0,
      default: 1,
    },
    packages: [
      {
        id: { type: Number, required: true },
        points: { type: Number, required: true, min: 1 },
        cost: { type: Number, required: true, min: 0.01 },
        bonusPoints: { type: Number, default: 0, min: 0 },
        popular: { type: Boolean, default: false },
      },
    ],
    allowManualAdjustments: { type: Boolean, default: false },
    adjustmentReasons: { type: [String], default: [] },
    lastUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: false,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

pointsConfigSchema.index(
  { isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

export const PointsConfig = mongoose.model("PointsConfig", pointsConfigSchema);

// helper: initialize default config if missing
PointsConfig.initializeDefaultConfiguration = async function () {
  const existing = await this.findOne({ isActive: true });
  if (existing) return existing;
  const defaultConfig = new this({
    pointToEuroRate: 1,
    currency: "EUR",
    packages: [
      { id: 1, points: 5, cost: 5, bonusPoints: 0 },
      { id: 2, points: 10, cost: 10, bonusPoints: 0 },
      { id: 3, points: 50, cost: 50, bonusPoints: 0 },
      { id: 4, points: 250, cost: 250, bonusPoints: 5, popular: true },
      { id: 5, points: 500, cost: 500, bonusPoints: 15 },
    ],
    lastUpdatedBy: new mongoose.Types.ObjectId(),
    isActive: true,
  });
  await defaultConfig.save();
  return defaultConfig;
};
