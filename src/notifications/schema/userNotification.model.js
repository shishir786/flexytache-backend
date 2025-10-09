import mongoose from "mongoose";

const userNotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "coupon_expiry_reminder",
        "coupon_activated",
        "coupon_earned",
        "booking_confirmed",
        "booking_completed",
        "review_request",
        "system_update",
        "promotional",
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
      couponId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "LoyaltyCoupon",
      },
      bookingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Booking",
      },
      // Can add more related data as needed
    },
    // Action button data (optional)
    actionButton: {
      text: String,
      action: String, // "view_coupon", "view_booking", "activate_coupon", etc.
      url: String,
    },
    expiresAt: {
      type: Date,
      // Notifications can auto-delete after 30 days
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: "userNotifications",
  }
);

// Indexes for better performance
userNotificationSchema.index({ userId: 1, isRead: 1 });
userNotificationSchema.index({ userId: 1, createdAt: -1 });
userNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to create coupon expiry reminder
userNotificationSchema.statics.createCouponExpiryReminder = function (
  userId,
  coupon
) {
  const expiryDate = new Date(coupon.expiresAt);
  const formattedDate = expiryDate.toLocaleDateString();

  return this.create({
    userId,
    type: "coupon_expiry_reminder",
    title: "Coupon Expiring Soon!",
    message: `Your ${coupon.discountValue}% discount coupon "${coupon.title}" expires on ${formattedDate}. Don't forget to use it!`,
    priority: "high",
    relatedData: {
      couponId: coupon._id,
    },
    actionButton: {
      text: "View Coupon",
      action: "view_coupon",
      url: `/loyalty/coupons/${coupon._id}`,
    },
  });
};

// Static method to create coupon earned notification
userNotificationSchema.statics.createCouponEarnedNotification = function (
  userId,
  coupon
) {
  return this.create({
    userId,
    type: "coupon_earned",
    title: "🎉 New Coupon Earned!",
    message: `Congratulations! You've earned a ${coupon.discountValue}% discount coupon. Valid until ${new Date(coupon.expiresAt).toLocaleDateString()}.`,
    priority: "high",
    relatedData: {
      couponId: coupon._id,
    },
    actionButton: {
      text: "Activate Coupon",
      action: "activate_coupon",
      url: `/loyalty/coupons/${coupon._id}/activate`,
    },
  });
};

// Instance method to mark as read
userNotificationSchema.methods.markAsRead = function () {
  this.isRead = true;
  return this.save();
};

const UserNotification = mongoose.model(
  "UserNotification",
  userNotificationSchema
);
export default UserNotification;
