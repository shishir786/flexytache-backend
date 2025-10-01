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
      ref: "Service",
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
    timeSlot: {
      startTime: {
        type: String,
        required: true,
      },
      endTime: {
        type: String,
        required: true,
      },
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "in-progress", "completed", "cancelled"],
      default: "pending",
    },
    location: {
      address: {
        type: String,
        required: true,
      },
      city: {
        type: String,
        required: true,
      },
      state: {
        type: String,
        required: true,
      },
      pincode: {
        type: String,
        required: true,
      },
      coordinates: {
        latitude: Number,
        longitude: Number,
      },
    },
    pricing: {
      basePrice: {
        type: Number,
        required: true,
      },
      taxes: {
        type: Number,
        default: 0,
      },
      discount: {
        type: Number,
        default: 0,
      },
      totalAmount: {
        type: Number,
        required: true,
      },
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "card", "wallet", "upi"],
      default: "cash",
    },
    notes: {
      type: String,
      trim: true,
    },
    rating: {
      stars: {
        type: Number,
        min: 1,
        max: 5,
      },
      review: {
        type: String,
        trim: true,
      },
      ratedAt: {
        type: Date,
      },
    },
    cancelledBy: {
      type: String,
      enum: ["user", "provider", "admin"],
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

// Pre-save middleware to calculate total amount
bookingSchema.pre("save", function (next) {
  if (this.pricing.basePrice !== undefined) {
    this.pricing.totalAmount =
      this.pricing.basePrice + this.pricing.taxes - this.pricing.discount;
  }
  next();
});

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
