import mongoose, { Schema } from "mongoose";
import baseUserSchema from "./baseUser.model.js";

// Provider-specific schema
const providerSchema = new Schema({
  payouts: { type: Number, default: 0 },
  services: [{ type: Schema.Types.ObjectId, ref: "Service" }],

  // Store initial service information when upgrading to provider
  initialService: {
    name: { type: String },
    category: {
      type: String,
      enum: [
        "home_services",
        "beauty_wellness",
        "tutoring_education",
        "tech_services",
        "automotive",
        "event_services",
        "health_fitness",
        "business_services",
        "other",
      ],
    },
    experienceYears: { type: Number, min: 0, max: 50 },
    hourlyPrice: { type: Number, min: 0 },
    description: { type: String, maxlength: 1000 },
    location: {
      address: { type: String },
      city: { type: String },
      state: { type: String },
      zipCode: { type: String },
      coordinates: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
      serviceRadius: { type: Number, default: 50 }, // miles
    },
  },

  // Provider business information
  businessInfo: {
    businessName: { type: String },
    businessType: {
      type: String,
      enum: ["individual", "small_business", "company"],
      default: "individual",
    },
    businessLicense: { type: String },
    insuranceInfo: { type: String },
    taxId: { type: String },
  },

  // Provider status & verification
  isVerified: { type: Boolean, default: false },
  verificationDate: { type: Date },
  verificationDocuments: [{ type: String }], // cloudinary URLs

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
  let totalFields = 7;

  if (this.avatar) completedFields++;
  if (this.initialService?.description) completedFields++;
  if (this.businessInfo?.businessName) completedFields++;
  if (this.initialService?.location?.zipCode) completedFields++;
  if (this.verificationDocuments?.length > 0) completedFields++;
  if (this.preferences?.minBookingPrice !== undefined) completedFields++;
  if (this.initialService?.hourlyPrice) completedFields++;

  return Math.round((completedFields / totalFields) * 100);
});

export const Provider = mongoose.model("Provider", providerSchema);
