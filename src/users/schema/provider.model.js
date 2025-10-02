import mongoose, { Schema } from "mongoose";
import baseUserSchema from "./baseUser.model.js";

// Provider-specific schema
const providerSchema = new Schema({
  payouts: { type: Number, default: 0 },
  services: [{ type: Schema.Types.ObjectId, ref: "ProviderService" }],

  // Basic provider information
  description: { type: String, maxlength: 1000 }, // About the provider
  hourlyPrice: { type: Number, min: 0 }, // Provider's hourly rate
  location: {
    address: { type: String },
    city: { type: String },
    state: { type: String },
    zipCode: { type: String },
    coordinates: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
  },
  serviceRadius: { type: Number, default: 50 }, // How far they will travel (in miles/km)

  // Provider status & verification
  isVerified: { type: Boolean, default: false },
  verificationDate: { type: Date },

  // Provider media
  featureVideo: {
    url: { type: String }, // Cloudinary video URL
    thumbnail: { type: String }, // Video thumbnail URL
    title: { type: String, maxlength: 100 },
    description: { type: String, maxlength: 500 },
    duration: { type: Number }, // duration in seconds
    uploadedAt: { type: Date, default: Date.now },
  },

  // Ratings & reviews
  averageRating: { type: Number, default: 0, min: 0, max: 5 },
  totalReviews: { type: Number, default: 0 },

  // Provider preferences
  preferences: {
    minBookingPrice: { type: Number, default: 0 },
    maxTravelDistance: { type: Number, default: 25 }, // miles
    acceptsOnlineBookings: { type: Boolean, default: true },
    requiresDeposit: { type: Boolean, default: false },
    depositPercentage: { type: Number, default: 0, min: 0, max: 100 },
  },

  // Performance metrics
  stats: {
    totalBookings: { type: Number, default: 0 },
    completedBookings: { type: Number, default: 0 },
    cancelledBookings: { type: Number, default: 0 },
    responseTimeHours: { type: Number, default: 24 }, // average response time
    completionRate: { type: Number, default: 0 }, // percentage
  },
});

// Extend with base schema
providerSchema.add(baseUserSchema);

// Methods for provider functionality
providerSchema.methods.updateRating = function (newRating) {
  const totalPoints = this.averageRating * this.totalReviews + newRating;
  this.totalReviews += 1;
  this.averageRating = totalPoints / this.totalReviews;
  return this.save();
};

providerSchema.methods.updateCompletionRate = function () {
  if (this.stats.totalBookings > 0) {
    this.stats.completionRate =
      (this.stats.completedBookings / this.stats.totalBookings) * 100;
  }
  return this.save();
};

// Virtual for profile completion percentage
providerSchema.virtual("profileCompletion").get(function () {
  let completedFields = 0;
  let totalFields = 6; // Updated based on new structure

  if (this.avatar) completedFields++;
  if (this.description) completedFields++;
  if (this.hourlyPrice) completedFields++;
  if (this.location?.zipCode) completedFields++;
  if (this.serviceRadius) completedFields++;
  if (this.featureVideo?.url) completedFields++;

  return Math.round((completedFields / totalFields) * 100);
});

export const Provider = mongoose.model("Provider", providerSchema);
