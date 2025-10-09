import mongoose from "mongoose";

const adminNotificationSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Assuming admins are also in User collection with role="admin"
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "new_user_registration",
        "new_provider_application",
        "provider_verification_request",
        "dispute_reported",
        "payment_issue",
        "system_error",
        "security_alert",
        "performance_alert",
        "content_moderation",
        "backup_status",
        "maintenance_required",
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
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      providerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      bookingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Booking",
      },
      serviceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Service",
      },
      // Can add more related data as needed
      errorCode: String,
      systemModule: String,
    },
    // Action button data (optional)
    actionButton: {
      text: String,
      action: String, // "view_user", "verify_provider", "resolve_dispute", etc.
      url: String,
    },
    expiresAt: {
      type: Date,
      // Admin notifications can stay longer (60 days)
      default: () => new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: "adminNotifications",
  }
);

// Indexes for better performance
adminNotificationSchema.index({ adminId: 1, isRead: 1 });
adminNotificationSchema.index({ adminId: 1, createdAt: -1 });
adminNotificationSchema.index({ priority: 1, isRead: 1 });
adminNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to create new user registration notification
adminNotificationSchema.statics.createNewUserNotification = function (
  adminId,
  user
) {
  return this.create({
    adminId,
    type: "new_user_registration",
    title: "👤 New User Registration",
    message: `New user ${user.fullname} (${user.email}) has registered on the platform.`,
    priority: "low",
    relatedData: {
      userId: user._id,
    },
    actionButton: {
      text: "View User",
      action: "view_user",
      url: `/admin/users/${user._id}`,
    },
  });
};

// Static method to create provider verification request
adminNotificationSchema.statics.createProviderVerificationRequest = function (
  adminId,
  provider
) {
  return this.create({
    adminId,
    type: "provider_verification_request",
    title: "🔍 Provider Verification Required",
    message: `Provider ${provider.fullname} has submitted documents for verification.`,
    priority: "high",
    relatedData: {
      providerId: provider._id,
    },
    actionButton: {
      text: "Review Documents",
      action: "verify_provider",
      url: `/admin/providers/${provider._id}/verify`,
    },
  });
};

// Static method to create system error notification
adminNotificationSchema.statics.createSystemErrorNotification = function (
  adminId,
  error,
  module
) {
  return this.create({
    adminId,
    type: "system_error",
    title: "🚨 System Error Detected",
    message: `Error in ${module}: ${error.message || error}`,
    priority: "urgent",
    relatedData: {
      errorCode: error.code || "UNKNOWN",
      systemModule: module,
    },
    actionButton: {
      text: "View Logs",
      action: "view_logs",
      url: `/admin/logs?module=${module}`,
    },
  });
};

// Instance method to mark as read
adminNotificationSchema.methods.markAsRead = function () {
  this.isRead = true;
  return this.save();
};

const AdminNotification = mongoose.model(
  "AdminNotification",
  adminNotificationSchema
);
export default AdminNotification;
