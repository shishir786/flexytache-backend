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
        "points_purchase",
        "subscription_purchase",
        "withdrawal_request",
        "withdrawal_approved",
        "withdrawal_rejected",
        "report_submitted",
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
        ref: "ProviderService",
      },
      reportId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Report",
      },
      // Can add more related data as needed
      errorCode: String,
      systemModule: String,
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
adminNotificationSchema.index({ adminId: 1, createdAt: -1 });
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
    relatedData: {
      userId: user._id,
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
    relatedData: {
      providerId: provider._id,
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
    relatedData: {
      errorCode: error.code || "UNKNOWN",
      systemModule: module,
    },
  });
};

adminNotificationSchema.statics.createReportNotification = function (
  adminId,
  report,
  reporter,
  provider
) {
  return this.create({
    adminId,
    type: "report_submitted",
    title: "New Report Submitted",
    // Use fullname when available, fall back to name, then email, then id
    message: `New report submitted by ${
      (reporter && (reporter.fullname || reporter.name || reporter.email)) ||
      reporter
    } against ${
      (provider && (provider.fullname || provider.name || provider.email)) ||
      provider
    }`,
    relatedData: {
      reportId: report._id,
      userId: reporter._id,
      providerId: provider._id,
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
