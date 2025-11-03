import mongoose, { Schema } from "mongoose";

const payoutSchema = new Schema(
  {
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },
    requestedPoints: {
      type: Number,
      required: true,
      min: [30, "Minimum withdrawal amount is 30 points"],
    },
    pointToEuroRate: {
      type: Number,
      required: true,
      default: 1, // 1 point = 1 Euro (admin configurable)
    },
    amountInEuros: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "approved",
        "rejected",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },
    requestDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    processedDate: {
      type: Date,
    },
    processedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
    },
    rejectionReason: {
      type: String,
      maxlength: 500,
    },
    // Stripe payment details (for future implementation)
    stripePaymentIntentId: {
      type: String,
    },
    stripeTransferId: {
      type: String,
    },
    // Provider's banking/payment details
    paymentMethod: {
      type: String,
      enum: ["stripe", "bank_transfer", "paypal"],
      default: "stripe",
    },
    paymentDetails: {
      // Bank account details for bank transfer
      bankAccount: {
        accountNumber: String,
        routingNumber: String,
        accountHolderName: String,
        bankName: String,
      },
      // Stripe account details
      stripeAccountId: String,
      // PayPal details
      paypalEmail: String,
    },
    // Transaction metadata
    transactionReference: {
      type: String,
      unique: true,
      sparse: true, // Only for completed transactions
    },
    adminNotes: {
      type: String,
      maxlength: 1000,
    },
    // Provider's available points at time of request
    providerPointsAtRequest: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient queries
payoutSchema.index({ providerId: 1, status: 1 });
payoutSchema.index({ status: 1, requestDate: -1 });
payoutSchema.index({ processedBy: 1, processedDate: -1 });

// Virtual for formatted amount
payoutSchema.virtual("formattedAmount").get(function () {
  return `€${this.amountInEuros.toFixed(2)}`;
});

// Pre-save middleware to calculate euro amount
payoutSchema.pre("save", function (next) {
  if (
    this.isModified("requestedPoints") ||
    this.isModified("pointToEuroRate")
  ) {
    this.amountInEuros = this.requestedPoints * this.pointToEuroRate;
  }
  next();
});

// Instance method to generate unique transaction reference
payoutSchema.methods.generateTransactionReference = function () {
  const timestamp = Date.now().toString();
  const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `WD-${timestamp}-${randomStr}`;
};

// Static method to get pending requests count
payoutSchema.statics.getPendingRequestsCount = function () {
  return this.countDocuments({ status: "pending" });
};

// Static method to get total approved amount for a period
payoutSchema.statics.getTotalApprovedAmount = function (startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        status: "completed",
        processedDate: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        totalAmount: { $sum: "$amountInEuros" },
        totalPoints: { $sum: "$requestedPoints" },
        count: { $sum: 1 },
      },
    },
  ]);
};

// Static method to get provider's withdrawal history
payoutSchema.statics.getProviderHistory = function (providerId, limit = 10) {
  return this.find({ providerId })
    .sort({ requestDate: -1 })
    .limit(limit)
    .populate("processedBy", "fullname email")
    .lean();
};

export const Payout = mongoose.model("Payout", payoutSchema);
