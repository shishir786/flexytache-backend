import mongoose, { Schema } from "mongoose";

// Subscription Configuration Schema - Admin can manage pricing
const subscriptionConfigSchema = new Schema(
  {
    userType: {
      type: String,
      enum: ["user", "provider"],
      required: true,
      unique: true,
    },
    monthlyPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "EUR",
      enum: ["EUR", "USD", "GBP"], // Can be extended later
    },
    durationDays: {
      type: Number,
      default: 30,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    features: [
      {
        name: { type: String, required: true },
        description: { type: String },
      },
    ],
    // For tracking configuration changes
    lastUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for formatted price
subscriptionConfigSchema.virtual("formattedPrice").get(function () {
  return `${this.monthlyPrice.toFixed(2)} ${this.currency}`;
});

// Static method to get pricing for a user type
subscriptionConfigSchema.statics.getPricingForUserType = async function (
  userType
) {
  const config = await this.findOne({ userType, isActive: true });
  return config;
};

// Static method to initialize default pricing
subscriptionConfigSchema.statics.initializeDefaultPricing = async function () {
  const existingConfigs = await this.find();

  if (existingConfigs.length === 0) {
    // Create default configurations
    await this.create([
      {
        userType: "user",
        monthlyPrice: 9.99,
        currency: "EUR",
        durationDays: 30,
        features: [
          {
            name: "Premium Badge",
            description: "Show premium status to providers",
          },
          {
            name: "Priority Support",
            description: "Faster customer support response",
          },
          {
            name: "Advanced Filters",
            description: "Access to premium search filters",
          },
          {
            name: "Unlimited Bookings",
            description: "No limits on monthly bookings",
          },
        ],
      },
      {
        userType: "provider",
        monthlyPrice: 5.0,
        currency: "EUR",
        durationDays: 30,
        features: [
          {
            name: "Reduced Commission",
            description: "Lower commission rates (13% vs 15%)",
          },
          {
            name: "Unlimited Services",
            description: "List unlimited services",
          },
          {
            name: "Priority Listing",
            description: "Higher visibility in search results",
          },
          {
            name: "Advanced Analytics",
            description: "Detailed performance metrics",
          },
          {
            name: "Premium Badge",
            description: "Show premium status to users",
          },
        ],
      },
    ]);
  }
};

export const SubscriptionConfig = mongoose.model(
  "SubscriptionConfig",
  subscriptionConfigSchema
);
