import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const providerBookingSchema = new Schema(
  {
    // Reference to the original booking
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true, // One provider booking per user booking
    },

    // Provider who owns this booking request
    provider: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },

    // User who made the booking
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Service that was booked
    service: {
      type: Schema.Types.ObjectId,
      ref: "ProviderService",
      required: true,
      index: true,
    },

    // Provider-specific status flow
    status: {
      type: String,
      enum: [
        "pending", // Initial state when user books
        "accepted", // Provider accepted the request
        "rejected", // Provider rejected the request
        "in-progress", // Service started (requires OTP)
        "completed", // Service completed
        "cancelled", // Cancelled by either party
      ],
      default: "pending",
      index: true,
    },

    // Booking details (copied from original booking)
    bookingDate: {
      type: Date,
      required: true,
      index: true,
    },

    location: {
      address: {
        type: String,
        required: true,
        trim: true,
      },
      apartmentNumber: {
        type: String,
        required: false,
        trim: true,
      },
    },

    // Booking details from user
    details: {
      type: String,
      required: false,
      trim: true,
      maxlength: 1000,
    },

    // Time slot for the service
    timeSlot: {
      startTime: String,
      endTime: String,
    },

    // OTP for starting service
    serviceOTP: {
      code: {
        type: String,
        default: null,
      },
      generatedAt: {
        type: Date,
        default: null,
      },
      expiresAt: {
        type: Date,
        default: null,
      },
      isUsed: {
        type: Boolean,
        default: false,
      },
      resendCount: {
        type: Number,
        default: 0,
      },
    },

    // Provider actions and timestamps
    acceptedAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    rejectionReason: {
      type: String,
      trim: true,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    // Provider notes/comments
    providerNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },

    // Service completion details
    serviceDetails: {
      beforeImages: [String], // Array of image URLs
      afterImages: [String], // Array of image URLs
      workDescription: String, // What was done
      additionalNotes: String, // Any extra notes
    },

    // Completion tracking for points transfer
    userCompleted: {
      type: Boolean,
      default: false,
    },
    userCompletedAt: {
      type: Date,
      default: null,
    },
    providerCompleted: {
      type: Boolean,
      default: false,
    },
    providerCompletedAt: {
      type: Date,
      default: null,
    },
    pointsTransferred: {
      type: Boolean,
      default: false,
    },
    pointsTransferredAt: {
      type: Date,
      default: null,
    },
    servicePointsPrice: {
      type: Number,
      required: true, // Store the points price at time of booking
    },
    // Coupon and discount information
    appliedCoupon: {
      couponId: {
        type: Schema.Types.ObjectId,
        ref: "LoyaltyCoupon",
        default: null,
      },
      discountAmount: {
        type: Number,
        default: 0,
      },
      finalPrice: {
        type: Number,
        default: null, // Will be set to servicePointsPrice - discountAmount
      },
    },
    // Commission and earnings tracking
    commissionRate: {
      type: Number,
      default: null, // Store the commission rate applied (0.13 for premium, 0.15 for standard)
    },
    platformCommission: {
      type: Number,
      default: null, // Points taken as commission by platform
    },
    providerEarnings: {
      type: Number,
      default: null, // Points actually received by provider after commission
    },

    // Revised offer system - provider can revise booking terms before accepting
    revisedOffer: {
      isActive: {
        type: Boolean,
        default: false, // True when provider has sent a revised offer pending user response
      },
      availableOnClientTime: {
        type: Boolean,
        default: true, // Can provider provide service on client's requested time?
      },
      quoteDetails: {
        type: String,
        trim: true,
        maxlength: 500, // Reason for price/time changes
      },
      newPrice: {
        type: Number,
        min: 0, // Provider's revised price
      },
      newDate: {
        type: Date, // New proposed date if availableOnClientTime is false
      },
      sentAt: {
        type: Date,
        default: null, // When the revised offer was sent
      },
      userResponse: {
        type: String,
        enum: ["pending", "accepted", "rejected"],
        default: "pending",
      },
      respondedAt: {
        type: Date,
        default: null, // When user responded to the offer
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for efficient queries
providerBookingSchema.index({ provider: 1, status: 1, bookingDate: -1 });
providerBookingSchema.index({ provider: 1, createdAt: -1 });
providerBookingSchema.index({ bookingDate: 1, status: 1 });
providerBookingSchema.index({ status: 1, createdAt: -1 });

// Virtual population for original booking details
providerBookingSchema.virtual("originalBooking", {
  ref: "Booking",
  localField: "bookingId",
  foreignField: "_id",
  justOne: true,
});

// Virtual population for user notes
providerBookingSchema.virtual("userNote", {
  ref: "Note",
  localField: "bookingId",
  foreignField: "bookingId",
  justOne: true,
});

// Ensure virtual fields are serialized
providerBookingSchema.set("toJSON", { virtuals: true });
providerBookingSchema.set("toObject", { virtuals: true });

// Add pagination plugin
providerBookingSchema.plugin(mongoosePaginate);

// Instance methods
providerBookingSchema.methods.acceptBooking = function () {
  this.status = "accepted";
  this.acceptedAt = new Date();
  return this.save();
};

providerBookingSchema.methods.rejectBooking = function (reason) {
  this.status = "rejected";
  this.rejectedAt = new Date();
  this.rejectionReason = reason || "";
  return this.save();
};

providerBookingSchema.methods.generateServiceOTP = function () {
  const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
  const expirationTime = new Date();
  expirationTime.setMinutes(expirationTime.getMinutes() + 30); // 30 minutes expiry

  // If this is a resend (existing OTP exists), increment resend count
  const currentResendCount = this.serviceOTP?.resendCount || 0;

  this.serviceOTP = {
    code: otp,
    generatedAt: new Date(),
    expiresAt: expirationTime,
    isUsed: false,
    resendCount: this.serviceOTP?.code ? currentResendCount + 1 : 0, // Increment if resending
  };

  return this.save();
};

providerBookingSchema.methods.startService = async function (otpCode) {
  const now = new Date();

  // Verify OTP
  if (!this.serviceOTP.code || this.serviceOTP.code !== otpCode) {
    throw new Error("Invalid OTP code");
  }

  if (this.serviceOTP.isUsed) {
    throw new Error("OTP has already been used");
  }

  if (now > this.serviceOTP.expiresAt) {
    throw new Error("OTP has expired");
  }

  // Mark OTP as used and start service
  this.serviceOTP.isUsed = true;
  this.status = "in-progress";
  this.startedAt = now;

  // Also update the main Booking to in-progress
  try {
    const { Booking } = await import(
      "../../userBookings/schema/booking.model.js"
    );
    await Booking.findByIdAndUpdate(this.bookingId, { status: "in-progress" });
  } catch (err) {
    console.error("Failed to update main Booking to in-progress:", err);
    // non-fatal
  }

  return this.save();
};

providerBookingSchema.methods.completeService = function (serviceDetails) {
  this.status = "completed";
  this.completedAt = new Date();

  if (serviceDetails) {
    this.serviceDetails = {
      beforeImages: serviceDetails.beforeImages || [],
      afterImages: serviceDetails.afterImages || [],
      workDescription: serviceDetails.workDescription || "",
      additionalNotes: serviceDetails.additionalNotes || "",
    };
  }

  return this.save();
};

// Methods for completion tracking and points transfer
providerBookingSchema.methods.markUserCompleted = function () {
  this.userCompleted = true;
  this.userCompletedAt = new Date();
  return this.checkAndTransferPoints();
};

providerBookingSchema.methods.markProviderCompleted = function () {
  this.providerCompleted = true;
  this.providerCompletedAt = new Date();
  return this.checkAndTransferPoints();
};

providerBookingSchema.methods.checkAndTransferPoints = async function () {
  // Only transfer points if both parties have completed and points haven't been transferred yet
  if (this.userCompleted && this.providerCompleted && !this.pointsTransferred) {
    await this.transferPoints();
    // Update the status of both the provider booking and the main booking
    this.status = "completed";
    const { Booking } = await import(
      "../../userBookings/schema/booking.model.js"
    );
    await Booking.findByIdAndUpdate(this.bookingId, {
      status: "completed",
      pointsTransferred: true,
      pointsTransferredAt: this.pointsTransferredAt, // use the same timestamp
    });
  }
  return this.save();
};

providerBookingSchema.methods.transferPoints = async function () {
  const { User } = await import("../../users/schema/user.model.js");
  const { Provider } = await import("../../users/schema/provider.model.js");

  try {
    // Get user and provider
    const user = await User.findById(this.user);
    const provider = await Provider.findById(this.provider);

    if (!user || !provider) {
      throw new Error("User or Provider not found");
    }

    // Check if user has enough points (use final price after discount)
    const userPaymentAmount =
      this.appliedCoupon?.finalPrice || this.servicePointsPrice;
    if (!user.hasEnoughPoints(userPaymentAmount)) {
      throw new Error("User has insufficient points");
    }

    // Calculate commission based on provider membership status
    // Commission is always calculated on the ORIGINAL service price, not the discounted price
    const totalAmount = this.servicePointsPrice; // Use original price for commission calculation
    const userActualPayment = userPaymentAmount; // What user actually pays (after discount)
    let commissionRate;
    let providerAmount;
    let platformCommission;

    if (provider.isPremiumMember) {
      // Premium members: 13% commission, 87% goes to provider
      commissionRate = 0.13;
      providerAmount = totalAmount * 0.87; // 87% to provider (keep decimals)
      platformCommission = totalAmount * 0.13; // 13% to platform (keep decimals)
    } else {
      // Standard members: 15% commission, 85% goes to provider
      commissionRate = 0.15;
      providerAmount = totalAmount * 0.85; // 85% to provider (keep decimals)
      platformCommission = totalAmount * 0.15; // 15% to platform (keep decimals)
    }

    // Transfer points: deduct actual payment from user, add calculated amount to provider
    // Record balances before changes
    const userPrevPoints = user.points;
    const providerPrevPoints = provider.points;

    await user.deductPoints(userActualPayment); // User pays discounted amount
    await provider.addPoints(providerAmount); // Provider gets amount based on original price

    // Create a user-side transaction recording the points deduction
    try {
      const TransactionService = (
        await import("../../transactions/transaction.service.js")
      ).default;
      await TransactionService.createPointsTransferTransaction({
        userId: user._id,
        userType: "User",
        amount: userActualPayment,
        previousBalance: userPrevPoints,
        newBalance: user.points,
        bookingId: this.bookingId,
        providerBookingId: this._id,
        providerId: provider._id,
        description: `Points deducted for booking ${this.bookingId}`,
        status: "completed",
        completedAt: new Date(),
      });
    } catch (txErr) {
      console.error(
        "Failed to create user points transfer transaction:",
        txErr
      );
      // non-fatal
    }

    // Mark as transferred and store commission details
    this.pointsTransferred = true;
    this.pointsTransferredAt = new Date();
    this.commissionRate = commissionRate;
    this.platformCommission = platformCommission;
    this.providerEarnings = providerAmount;

    console.log(`Points transfer completed:
      - Original booking amount: ${totalAmount} points
      - User actual payment: ${userActualPayment} points
      - Discount applied: ${totalAmount - userActualPayment} points
      - Provider membership: ${provider.isPremiumMember ? "Premium" : "Standard"}
      - Commission rate: ${commissionRate * 100}%
      - Platform commission: ${platformCommission} points (on original price)
      - Provider earnings: ${providerAmount} points`);
    // Save the booking state first
    await this.save();

    // Update provider stats: increment completedBookings and recalculate completion rate
    try {
      const { Provider } = await import("../../users/schema/provider.model.js");
      if (provider && provider._id) {
        await Provider.findByIdAndUpdate(provider._id, {
          $inc: { "stats.completedBookings": 1 },
        });
        const updatedProv = await Provider.findById(provider._id);
        if (updatedProv) await updatedProv.updateCompletionRate();
      }
    } catch (err) {
      console.error(
        "Failed to update provider stats after points transfer:",
        err
      );
      // non-fatal
    }

    // Record transaction for provider earnings
    try {
      const TransactionService = (
        await import("../../transactions/transaction.service.js")
      ).default;
      await TransactionService.createProviderEarningsTransaction({
        providerId: provider._id,
        amount: 0,
        pointsEarned: providerAmount,
        previousBalance: provider.points - providerAmount,
        newBalance: provider.points,
        bookingId: this.bookingId,
        providerBookingId: this._id,
        description: `Earnings for booking ${this.bookingId}`,
        status: "completed",
        completedAt: new Date(),
      });
    } catch (err) {
      console.error("Failed to create provider earnings transaction:", err);
      // non-fatal
    }

    // Increment the completedJobs counter on the service.
    // Use the ProviderService model directly to avoid circular controller imports.
    try {
      const { ProviderService } = await import(
        "../../providerServices/schema/providerService.model.js"
      );
      await ProviderService.findByIdAndUpdate(this.service, {
        $inc: { completedJobs: 1 },
      });
    } catch (err) {
      console.error("Failed to increment completedJobs for service:", err);
      // Do not throw - points transfer has already succeeded; log and continue
    }

    return this;
  } catch (error) {
    console.error("Points transfer failed:", error);
    throw error;
  }
};

// Static methods for provider queries
providerBookingSchema.statics.getProviderBookings = async function (
  providerId,
  options = {}
) {
  const {
    status,
    page = 1,
    limit = 10,
    startDate,
    endDate,
    includeUserNotes = false,
  } = options;

  // Build filter
  const filter = { provider: providerId };

  if (status) {
    filter.status = status;
  }

  if (startDate || endDate) {
    filter.bookingDate = {};
    if (startDate) filter.bookingDate.$gte = new Date(startDate);
    if (endDate) filter.bookingDate.$lte = new Date(endDate);
  }

  // Pagination options
  const paginateOptions = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { bookingDate: -1, createdAt: -1 },
    populate: [
      { path: "user", select: "fullname email avatar phone" },
      { path: "service", select: "name description category pricing" },
    ],
  };

  // Include user notes if requested
  if (includeUserNotes) {
    paginateOptions.populate.push({ path: "userNote" });
  }

  return await this.paginate(filter, paginateOptions);
};

providerBookingSchema.statics.getBookingStats = async function (
  providerId,
  period = "month",
  startDateOverride,
  endDateOverride
) {
  const now = new Date();
  let startDate;
  let endDate;

  // If caller provided explicit startDate/endDate, use them (ISO strings expected)
  if (startDateOverride || endDateOverride) {
    startDate = startDateOverride ? new Date(startDateOverride) : new Date(0);
    endDate = endDateOverride ? new Date(endDateOverride) : now;
  } else {
    switch (period) {
      case "week":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "month":
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case "year":
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    endDate = now;
  }

  const stats = await this.aggregate([
    {
      $match: {
        provider: new mongoose.Types.ObjectId(providerId),
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalAmount: {
          $sum: {
            $cond: [
              { $eq: ["$status", "completed"] },
              "$pricing.totalAmount",
              0,
            ],
          },
        },
      },
    },
  ]);

  // Format the results
  const formattedStats = {
    totalBookings: 0,
    bookingRequests: 0,
    accepted: 0,
    rejected: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    cancelled: 0,
    totalRevenue: 0,
  };

  stats.forEach((stat) => {
    formattedStats.totalBookings += stat.count;
    formattedStats[stat._id.replace("-", "")] = stat.count;
    formattedStats.totalRevenue += stat.totalAmount || 0;
  });

  return formattedStats;
};

export const ProviderBooking = mongoose.model(
  "ProviderBooking",
  providerBookingSchema
);
