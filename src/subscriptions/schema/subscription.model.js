import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

// Subscription Schema - Individual subscription records
const subscriptionSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "userModel", // Dynamic reference based on userModel field
    },
    userModel: {
      type: String,
      required: true,
      enum: ["User", "Provider"],
    },
    userType: {
      type: String,
      required: true,
      enum: ["user", "provider"],
    },
    // Subscription details
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "expired", "cancelled", "pending"],
      default: "active",
    },
    // Payment information
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "EUR",
    },
    paymentMethod: {
      type: String,
      enum: ["card", "paypal", "bank_transfer", "stripe"],
      default: "stripe",
    },
    paymentReference: {
      type: String, // External payment system reference
    },
    // Configuration reference
    configSnapshot: {
      monthlyPrice: { type: Number, required: true },
      durationDays: { type: Number, required: true },
      features: [
        {
          name: { type: String },
          description: { type: String },
        },
      ],
    },
    // Auto-renewal settings
    autoRenew: {
      type: Boolean,
      default: false,
    },
    // Cancellation details
    cancelledAt: {
      type: Date,
    },
    cancellationReason: {
      type: String,
    },
    // Admin notes
    adminNotes: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better performance
subscriptionSchema.index({ user: 1, userModel: 1 });
subscriptionSchema.index({ endDate: 1 });
subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ startDate: 1, endDate: 1 });

// Virtual for days remaining
subscriptionSchema.virtual("daysRemaining").get(function () {
  if (this.status !== "active") return 0;

  const now = new Date();
  const end = new Date(this.endDate);
  const diffTime = end - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
});

// Virtual for subscription duration in days
subscriptionSchema.virtual("durationDays").get(function () {
  const start = new Date(this.startDate);
  const end = new Date(this.endDate);
  const diffTime = end - start;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for checking if subscription is active and not expired
subscriptionSchema.virtual("isCurrentlyActive").get(function () {
  const now = new Date();
  return this.status === "active" && this.endDate > now;
});

// Static method to find active subscription for a user
subscriptionSchema.statics.findActiveSubscription = async function (
  userId,
  userType
) {
  const userModel = userType === "user" ? "User" : "Provider";
  return await this.findOne({
    user: userId,
    userModel: userModel,
    status: "active",
    endDate: { $gt: new Date() },
  }).sort({ endDate: -1 });
};

// Static method to find expired subscriptions that need processing
subscriptionSchema.statics.findExpiredSubscriptions = async function () {
  return await this.find({
    status: "active",
    endDate: { $lte: new Date() },
  }).populate("user");
};

// Instance method to check if subscription is expired
subscriptionSchema.methods.checkAndUpdateExpiration = async function () {
  if (this.status === "active" && this.endDate <= new Date()) {
    this.status = "expired";
    await this.save();
    return true;
  }
  return false;
};

// Instance method to cancel subscription
subscriptionSchema.methods.cancel = async function (reason = "") {
  this.status = "cancelled";
  this.cancelledAt = new Date();
  this.cancellationReason = reason;
  await this.save();
};

// Instance method to renew subscription
subscriptionSchema.methods.renew = async function (newEndDate, newAmount) {
  // Create a new subscription record for renewal
  const renewalData = {
    user: this.user,
    userModel: this.userModel,
    userType: this.userType,
    startDate: this.endDate, // Start from where the current one ends
    endDate: newEndDate,
    status: "active",
    amount: newAmount,
    currency: this.currency,
    paymentMethod: this.paymentMethod,
    configSnapshot: this.configSnapshot,
    autoRenew: this.autoRenew,
  };

  // Mark current subscription as completed
  this.status = "expired";
  await this.save();

  // Create new subscription
  return await this.constructor.create(renewalData);
};

// Middleware to set endDate if not provided
subscriptionSchema.pre("save", function (next) {
  if (this.isNew && !this.endDate) {
    const durationDays = this.configSnapshot?.durationDays || 30;
    this.endDate = new Date(
      this.startDate.getTime() + durationDays * 24 * 60 * 60 * 1000
    );
  }
  next();
});

// Add pagination plugin
subscriptionSchema.plugin(mongoosePaginate);

export const Subscription = mongoose.model("Subscription", subscriptionSchema);
