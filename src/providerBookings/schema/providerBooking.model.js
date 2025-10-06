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
        "booking-request", // Initial state when user books
        "accepted", // Provider accepted the request
        "rejected", // Provider rejected the request
        "pending", // Accepted and pending to start
        "in-progress", // Service started (requires OTP)
        "completed", // Service completed
        "cancelled", // Cancelled by either party
      ],
      default: "booking-request",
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
      coordinates: {
        latitude: Number,
        longitude: Number,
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

  this.serviceOTP = {
    code: otp,
    generatedAt: new Date(),
    expiresAt: expirationTime,
    isUsed: false,
  };

  return this.save();
};

providerBookingSchema.methods.startService = function (otpCode) {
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

    // Check if user has enough points
    if (!user.hasEnoughPoints(this.servicePointsPrice)) {
      throw new Error("User has insufficient points");
    }

    // Transfer points: deduct from user, add to provider
    await user.deductPoints(this.servicePointsPrice);
    await provider.addPoints(this.servicePointsPrice);

    // Mark as transferred
    this.pointsTransferred = true;
    this.pointsTransferredAt = new Date();

    return this.save();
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
  period = "month"
) {
  const now = new Date();
  let startDate;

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

  const stats = await this.aggregate([
    {
      $match: {
        provider: new mongoose.Types.ObjectId(providerId),
        createdAt: { $gte: startDate },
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
