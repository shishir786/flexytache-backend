import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    // Unique transaction identifier
    transactionId: {
      type: String,
      required: true,
      unique: true,
      default: function () {
        return `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      },
    },

    // Transaction type
    type: {
      type: String,
      required: true,
      enum: [
        "points_purchase",
        "subscription_payment",
        "refund",
        "fee",
        "provider_earnings",
        "points_transfer",
        "payout",
      ],
      index: true,
    },

    // User who made the transaction
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "userType",
      index: true,
    },

    // User type (provider or user)
    userType: {
      type: String,
      required: true,
      enum: ["Provider", "User"],
      default: "Provider",
    },

    // Financial details
    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      required: true,
      default: "EUR",
      enum: ["EUR", "USD", "GBP"],
    },

    // Transaction status
    status: {
      type: String,
      required: true,
      enum: ["pending", "completed", "failed", "refunded"],
      default: "pending",
      index: true,
    },

    // Payment method used
    paymentMethod: {
      type: String,
      required: true,
      enum: [
        "card",
        "stripe",
        "paypal",
        "bank_transfer",
        "apple_pay",
        "google_pay",
        "points",
      ],
    },

    // Points purchase specific details
    pointsDetails: {
      pointsPurchased: {
        type: Number,
        min: 0,
      },
      pointsRate: {
        type: Number, // EUR per point
        min: 0,
      },
      previousBalance: {
        type: Number,
        min: 0,
      },
      newBalance: {
        type: Number,
        min: 0,
      },
    },

    // Provider earnings details (points credited to provider when a service completes)
    providerDetails: {
      pointsEarned: { type: Number, min: 0 },
      previousBalance: { type: Number, min: 0 },
      newBalance: { type: Number, min: 0 },
      bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking" },
      providerBookingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ProviderBooking",
      },
    },

    // Payout / withdrawal specific details
    payoutDetails: {
      requestedPoints: { type: Number, min: 0 },
      amountInEuros: { type: Number, min: 0 },
      pointToEuroRate: { type: Number, min: 0 },
      payoutId: { type: mongoose.Schema.Types.ObjectId, ref: "Payout" },
    },

    // Subscription payment specific details
    subscriptionDetails: {
      subscriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Subscription",
      },
      planType: {
        type: String,
        enum: ["basic", "premium", "enterprise"],
      },
      duration: {
        type: Number, // duration in days
        min: 1,
      },
      startDate: {
        type: Date,
      },
      endDate: {
        type: Date,
      },
    },

    // Payment gateway details
    paymentGatewayData: {
      stripePaymentId: String,
      stripeCustomerId: String,
      paypalTransactionId: String,
      gatewayFee: {
        type: Number,
        min: 0,
        default: 0,
      },
      netAmount: {
        type: Number, // amount after gateway fees
        min: 0,
      },
    },

    // Metadata and tracking
    description: {
      type: String,
      maxlength: 500,
    },

    // Related transaction (for refunds)
    relatedTransactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
    },

    // Admin who processed (if applicable)
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
    },

    // Processing timestamps
    processedAt: Date,
    completedAt: Date,
    failedAt: Date,

    // Error information (if failed)
    errorMessage: String,
    errorCode: String,

    // Additional metadata
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better query performance
transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ type: 1, createdAt: -1 });
transactionSchema.index({ userId: 1, createdAt: -1 });
transactionSchema.index({ status: 1, createdAt: -1 });
transactionSchema.index({
  createdAt: -1,
  type: 1,
  status: 1,
}); // Compound index for analytics

// Virtual for formatted amount
transactionSchema.virtual("formattedAmount").get(function () {
  return `${this.currency} ${this.amount.toFixed(2)}`;
});

// Virtual for transaction age
transactionSchema.virtual("ageInDays").get(function () {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Static method to get revenue by month
transactionSchema.statics.getMonthlyRevenue = async function (
  year = new Date().getFullYear()
) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year + 1, 0, 1);

  return await this.aggregate([
    {
      $match: {
        status: "completed",
        createdAt: {
          $gte: startDate,
          $lt: endDate,
        },
      },
    },
    {
      $group: {
        _id: {
          month: { $month: "$createdAt" },
          type: "$type",
        },
        totalAmount: { $sum: "$amount" },
        transactionCount: { $sum: 1 },
        avgAmount: { $avg: "$amount" },
      },
    },
    {
      $group: {
        _id: "$_id.month",
        monthlyTotal: { $sum: "$totalAmount" },
        totalTransactions: { $sum: "$transactionCount" },
        byType: {
          $push: {
            type: "$_id.type",
            amount: "$totalAmount",
            count: "$transactionCount",
            average: "$avgAmount",
          },
        },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);
};

// Static method to get yearly revenue summary
transactionSchema.statics.getYearlyRevenueSummary = async function (
  startYear,
  endYear
) {
  const start = new Date(startYear || 2020, 0, 1);
  const end = new Date((endYear || new Date().getFullYear()) + 1, 0, 1);

  return await this.aggregate([
    {
      $match: {
        status: "completed",
        createdAt: {
          $gte: start,
          $lt: end,
        },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          type: "$type",
        },
        totalAmount: { $sum: "$amount" },
        transactionCount: { $sum: 1 },
      },
    },
    {
      $group: {
        _id: "$_id.year",
        yearlyTotal: { $sum: "$totalAmount" },
        totalTransactions: { $sum: "$transactionCount" },
        byType: {
          $push: {
            type: "$_id.type",
            amount: "$totalAmount",
            count: "$transactionCount",
          },
        },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);
};

// Static method to get transaction statistics
transactionSchema.statics.getTransactionStats = async function (period = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - period);

  return await this.aggregate([
    {
      $facet: {
        overall: [
          {
            $match: { status: "completed" },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$amount" },
              totalTransactions: { $sum: 1 },
              avgTransactionAmount: { $avg: "$amount" },
            },
          },
        ],
        recent: [
          {
            $match: {
              status: "completed",
              createdAt: { $gte: startDate },
            },
          },
          {
            $group: {
              _id: null,
              recentRevenue: { $sum: "$amount" },
              recentTransactions: { $sum: 1 },
              avgRecentAmount: { $avg: "$amount" },
            },
          },
        ],
        byType: [
          {
            $match: { status: "completed" },
          },
          {
            $group: {
              _id: "$type",
              revenue: { $sum: "$amount" },
              count: { $sum: 1 },
              avgAmount: { $avg: "$amount" },
            },
          },
        ],
        byStatus: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              totalAmount: { $sum: "$amount" },
            },
          },
        ],
      },
    },
  ]);
};

// Instance method to mark as completed
transactionSchema.methods.markCompleted = function (paymentData = {}) {
  this.status = "completed";
  this.completedAt = new Date();

  if (paymentData.stripePaymentId) {
    this.paymentGatewayData.stripePaymentId = paymentData.stripePaymentId;
  }

  if (paymentData.gatewayFee) {
    this.paymentGatewayData.gatewayFee = paymentData.gatewayFee;
    this.paymentGatewayData.netAmount = this.amount - paymentData.gatewayFee;
  }

  return this.save();
};

// Instance method to mark as failed
transactionSchema.methods.markFailed = function (errorMessage, errorCode) {
  this.status = "failed";
  this.failedAt = new Date();
  this.errorMessage = errorMessage;
  this.errorCode = errorCode;

  return this.save();
};

// Pre-save middleware to set net amount if not provided
transactionSchema.pre("save", function (next) {
  if (!this.paymentGatewayData.netAmount) {
    this.paymentGatewayData.netAmount =
      this.amount - (this.paymentGatewayData.gatewayFee || 0);
  }
  next();
});

export const Transaction = mongoose.model("Transaction", transactionSchema);
