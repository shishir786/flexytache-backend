import mongoose, { Schema } from "mongoose";

const bookingSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    service: {
      type: Schema.Types.ObjectId,
      ref: "ProviderService",
      required: true,
    },
    provider: {
      type: Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
    },
    bookingDate: {
      type: Date,
      required: true,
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
        latitude: {
          type: Number,
          required: false, // Optional for map integration
        },
        longitude: {
          type: Number,
          required: false, // Optional for map integration
        },
      },
    },
    details: {
      type: String,
      required: false,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "in-progress", "completed", "cancelled"],
      default: "pending",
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
    // Optional fields that can be added later
    timeSlot: {
      startTime: String,
      endTime: String,
    },
    rating: {
      stars: {
        type: Number,
        min: 1,
        max: 5,
      },
      review: String,
      ratedAt: Date,
    },
    cancelledBy: {
      type: String,
      enum: ["user", "provider"],
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
    cancelledAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient queries
bookingSchema.index({ user: 1, bookingDate: -1 });
bookingSchema.index({ provider: 1, bookingDate: -1 });
bookingSchema.index({ status: 1 });

// Virtual population for notes
bookingSchema.virtual("note", {
  ref: "Note",
  localField: "_id",
  foreignField: "bookingId",
  justOne: true, // Since we have one note per booking
});

// Virtual population for provider booking
bookingSchema.virtual("providerBooking", {
  ref: "ProviderBooking",
  localField: "_id",
  foreignField: "bookingId",
  justOne: true,
});

// Ensure virtual fields are serialized
bookingSchema.set("toJSON", { virtuals: true });
bookingSchema.set("toObject", { virtuals: true });

// Method to check if booking can be cancelled
bookingSchema.methods.canBeCancelled = function () {
  const now = new Date();
  const bookingDateTime = new Date(this.bookingDate);
  const timeDifference = bookingDateTime.getTime() - now.getTime();
  const hoursDifference = timeDifference / (1000 * 3600);

  return (
    (this.status === "pending" || this.status === "confirmed") &&
    hoursDifference > 2
  ); // Can cancel if booking is at least 2 hours away
};

// Method to update booking status
bookingSchema.methods.updateStatus = function (newStatus) {
  this.status = newStatus;
  if (newStatus === "cancelled") {
    this.cancelledAt = new Date();
  }
  return this.save();
};

export const Booking = mongoose.model("Booking", bookingSchema);
