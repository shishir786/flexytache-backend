import mongoose, { Schema } from "mongoose";

const providerServiceSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: "ServiceCategory",
      required: true,
    },
    pricing: {
      type: {
        type: String,
        enum: ["fixed", "hourly", "per-service"],
        default: "fixed",
      },
      basePrice: {
        type: Number,
        required: true,
        min: 0,
      },
      currency: {
        type: String,
        default: "EUR",
      },
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
    },
    servicePhoto: {
      type: String, // Local image URL
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "in progress", "completed"],
      default: "pending",
    },

    // Rating fields (updated by review system)
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
providerServiceSchema.index({ category: 1 });
providerServiceSchema.index({ createdBy: 1 });
providerServiceSchema.index({ status: 1 });
providerServiceSchema.index({ createdAt: -1 });

export const ProviderService = mongoose.model(
  "ProviderService",
  providerServiceSchema
);
