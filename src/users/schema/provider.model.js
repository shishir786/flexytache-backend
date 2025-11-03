import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import baseUserSchema from "./baseUser.model.js";

// Provider-specific schema
const providerSchema = new Schema({
  points: { type: Number, default: 0, min: 0 }, // Points balance (renamed from payouts)
  // Total points paid out to the provider (sum of completed withdrawals)
  payouts: { type: Number, default: 0, min: 0 },
  services: [{ type: Schema.Types.ObjectId, ref: "ProviderService" }],

  // Basic provider information
  description: { type: String, maxlength: 1000 }, // About the provider
  hourlyPrice: { type: Number, min: 0 }, // Provider's hourly rate
  location: {
    address: { type: String },
    city: { type: String },
    state: { type: String },
    zipCode: { type: String },
  },
  serviceRadius: { type: Number, default: 50 }, // How far they will travel (in km)

  // Provider status & verification
  isVerified: { type: Boolean, default: false },
  verificationDate: { type: Date },

  // Provider media - Feature Videos (Max 3)
  featureVideos: {
    type: [
      {
        url: { type: String, required: true },
        title: { type: String, maxlength: 100 }, // Optional video title
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    validate: {
      validator: function (videos) {
        return videos.length <= 3;
      },
      message: "Maximum 3 feature videos allowed",
    },
    default: [],
  },

  // Ratings & reviews
  averageRating: { type: Number, default: 0, min: 0, max: 5 },
  totalReviews: { type: Number, default: 0 },

  // Performance metrics
  stats: {
    totalBookings: { type: Number, default: 0 },
    completedBookings: { type: Number, default: 0 },
    cancelledBookings: { type: Number, default: 0 },
    responseTimeHours: { type: Number, default: 24 }, // average response time
    completionRate: { type: Number, default: 0 }, // percentage
  },

  // Stripe Connect account status (stripeAccountId is in base schema)
  stripeConnectStatus: {
    isVerified: { type: Boolean, default: false }, // charges_enabled && payouts_enabled
    chargesEnabled: { type: Boolean, default: false },
    payoutsEnabled: { type: Boolean, default: false },
    detailsSubmitted: { type: Boolean, default: false },
    connectedAt: { type: Date },
    verifiedAt: { type: Date },
    lastStatusCheck: { type: Date },
  },
});

// Extend with base schema
providerSchema.add(baseUserSchema);

// Instance methods for points management
providerSchema.methods.hasEnoughPoints = function (requiredPoints) {
  return this.points >= requiredPoints;
};

providerSchema.methods.deductPoints = function (amount) {
  if (this.points < amount) {
    throw new Error("Insufficient points");
  }
  this.points -= amount;
  return this.save();
};

providerSchema.methods.addPoints = function (amount) {
  this.points += amount;
  return this.save();
};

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

// Stripe account management methods
providerSchema.methods.connectStripeAccount = function (
  stripeAccountId,
  accountDetails = {}
) {
  this.stripeAccountId = stripeAccountId;
  this.stripeConnectStatus.connectedAt = new Date();
  this.stripeConnectStatus.lastStatusCheck = new Date();

  // Update capabilities if provided
  if (accountDetails.charges_enabled !== undefined) {
    this.stripeConnectStatus.chargesEnabled = accountDetails.charges_enabled;
  }
  if (accountDetails.payouts_enabled !== undefined) {
    this.stripeConnectStatus.payoutsEnabled = accountDetails.payouts_enabled;
  }
  if (accountDetails.details_submitted !== undefined) {
    this.stripeConnectStatus.detailsSubmitted =
      accountDetails.details_submitted;
  }

  // Check if fully verified
  this.updateStripeVerificationStatus();

  // Return this for method chaining, don't auto-save
  return this;
};

providerSchema.methods.updateStripeVerificationStatus = function () {
  const isFullyVerified =
    this.stripeConnectStatus.chargesEnabled &&
    this.stripeConnectStatus.payoutsEnabled &&
    this.stripeConnectStatus.detailsSubmitted;

  if (isFullyVerified && !this.stripeConnectStatus.isVerified) {
    this.stripeConnectStatus.isVerified = true;
    this.stripeConnectStatus.verifiedAt = new Date();
  } else if (!isFullyVerified && this.stripeConnectStatus.isVerified) {
    this.stripeConnectStatus.isVerified = false;
    this.stripeConnectStatus.verifiedAt = null;
  }

  this.stripeConnectStatus.lastStatusCheck = new Date();
};

providerSchema.methods.hasStripeAccount = function () {
  return !!this.stripeAccountId;
};

providerSchema.methods.isStripeVerified = function () {
  return this.stripeConnectStatus.isVerified;
};

providerSchema.methods.canReceivePayouts = function () {
  return this.hasStripeAccount() && this.isStripeVerified();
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

// Add pagination plugin
providerSchema.plugin(mongoosePaginate);

export const Provider = mongoose.model("Provider", providerSchema);
