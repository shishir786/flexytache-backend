import mongoose, { Schema } from "mongoose";

const pointsTxSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    packageId: { type: Number, required: true },
    packagePoints: { type: Number, required: true },
    bonusPoints: { type: Number, default: 0 },
    totalPoints: { type: Number, required: true },
    amount: { type: Number, required: true }, // stored in smallest unit (cents)
    currency: { type: String, required: true },
    stripeSessionId: { type: String },
    stripePaymentIntentId: { type: String },
    status: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
    },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const PointsTransaction = mongoose.model(
  "PointsTransaction",
  pointsTxSchema
);
