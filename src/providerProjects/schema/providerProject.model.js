import mongoose, { Schema } from "mongoose";

const providerProjectSchema = new Schema(
  {
    projectName: {
      type: String,
      required: true,
      trim: true,
    },
    projectAddress: {
      type: String,
      required: true,
      trim: true,
    },
    projectPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    serviceType: {
      type: Schema.Types.ObjectId,
      ref: "ServiceCategory",
      required: true,
    },
    projectDetails: {
      type: String,
      required: true,
      trim: true,
    },
    projectPhoto: {
      type: String, // URL to the uploaded photo
      required: true,
    },
    provider: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
    },
    // Soft-delete and activity flag
    isActive: {
      type: Boolean,
      default: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient queries
providerProjectSchema.index({ provider: 1 });
providerProjectSchema.index({ serviceType: 1 });
providerProjectSchema.index({ isActive: 1 });

export const ProviderProject = mongoose.model(
  "ProviderProject",
  providerProjectSchema
);
