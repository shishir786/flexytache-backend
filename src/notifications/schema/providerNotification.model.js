import mongoose from "mongoose";

const providerNotificationSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Assuming providers are also in User collection with role="provider"
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "new_booking_request",
        "booking_confirmed",
        "booking_cancelled",
        "booking_completed",
        "booking_offer_accepted",
        "booking_offer_rejected",
        "payment_received",
        "review_received",
        "profile_verification",
        "system_update",
        "promotional",
        "performance_report",
        // Payout / withdrawal related notifications
        "withdrawal_request",
        "withdrawal_approved",
        "withdrawal_rejected",
      ],
    },
    title: {
      type: String,
      required: true,
      maxlength: 100,
    },
    message: {
      type: String,
      required: true,
      maxlength: 500,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    // Related data for different notification types
    relatedData: {
      bookingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Booking",
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      serviceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ProviderService",
      },
      reviewId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Review",
      },
      response: {
        type: String,
        enum: ["accepted", "rejected"],
      },
      // Can add more related data as needed
    },
    // Action button data (optional)
    actionButton: {
      text: String,
      action: String, // "view_booking", "respond_booking", "view_review", etc.
      url: String,
    },
    expiresAt: {
      type: Date,
      // Notifications can auto-delete after 60 days
      default: () => new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: "providerNotifications",
  }
);

// Indexes for better performance
providerNotificationSchema.index({ providerId: 1, isRead: 1 });
providerNotificationSchema.index({ providerId: 1, createdAt: -1 });
providerNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to create new booking notification
providerNotificationSchema.statics.createNewBookingNotification = function (
  providerId,
  booking,
  user
) {
  return this.create({
    providerId,
    type: "new_booking_request",
    title: "🔔 New Booking Request",
    message: `You have a new booking request from ${user.fullname}. Please review and respond.`,
    priority: "high",
    relatedData: {
      bookingId: booking._id,
      userId: user._id,
    },
    actionButton: {
      text: "View Booking",
      action: "view_booking",
      url: `/provider/bookings/${booking._id}`,
    },
  });
};

// Static method to create review received notification
providerNotificationSchema.statics.createReviewReceivedNotification = function (
  providerId,
  review,
  user
) {
  return this.create({
    providerId,
    type: "review_received",
    title: "⭐ New Review Received",
    message: `${user.fullname} left a ${review.rating}-star review for your service.`,
    priority: "medium",
    relatedData: {
      reviewId: review._id,
      userId: user._id,
      bookingId: review.bookingId,
    },
    actionButton: {
      text: "View Review",
      action: "view_review",
      url: `/provider/reviews/${review._id}`,
    },
  });
};

// Instance method to mark as read
providerNotificationSchema.methods.markAsRead = function () {
  this.isRead = true;
  return this.save();
};

const ProviderNotification = mongoose.model(
  "ProviderNotification",
  providerNotificationSchema
);
export default ProviderNotification;
