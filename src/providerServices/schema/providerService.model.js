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
    pointsPrice: {
      type: Number,
      required: true,
      min: 1, // Minimum 1 point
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
    completedJobs: {
      type: Number,
      default: 0,
      min: 0, // Number of jobs completed when both user and provider mark as complete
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
providerServiceSchema.index({ createdAt: -1 });
providerServiceSchema.index({ completedJobs: -1 }); // For sorting by most completed jobs

// Method to increment completed jobs when both user and provider mark booking as complete
providerServiceSchema.methods.incrementCompletedJobs = async function () {
  this.completedJobs += 1;
  return await this.save();
};

export const ProviderService = mongoose.model(
  "ProviderService",
  providerServiceSchema
);
