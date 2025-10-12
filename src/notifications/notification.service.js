import { Admin } from "../admin/schema/admin.model.js";
import AdminNotification from "./schema/adminNotification.model.js";
import ProviderNotification from "./schema/providerNotification.model.js";
import UserNotification from "./schema/userNotification.model.js";

class NotificationService {
  // ============================================
  // USER NOTIFICATIONS
  // ============================================

  static async createUserNotification(userId, type, data) {
    try {
      const notificationData = {
        userId,
        type,
        title: data.title,
        message: data.message,
        priority: data.priority || "medium",
        relatedData: data.relatedData || {},
        actionButton: data.actionButton || null,
      };

      return await UserNotification.create(notificationData);
    } catch (error) {
      console.error("Error creating user notification:", error);
      throw error;
    }
  }

  static async createCouponExpiryReminder(userId, coupon) {
    try {
      return await UserNotification.createCouponExpiryReminder(userId, coupon);
    } catch (error) {
      console.error("Error creating coupon expiry reminder:", error);
      throw error;
    }
  }

  static async createCouponEarnedNotification(
    userId,
    coupon,
    requiredBookings = 5
  ) {
    try {
      return await UserNotification.createCouponEarnedNotification(
        userId,
        coupon,
        requiredBookings
      );
    } catch (error) {
      console.error("Error creating coupon earned notification:", error);
      throw error;
    }
  }

  static async createBookingConfirmedNotification(userId, booking) {
    try {
      const scheduledDate = new Date(
        booking.scheduledDate
      ).toLocaleDateString();
      return await UserNotification.create({
        userId,
        type: "booking_confirmed",
        title: "✅ Booking Confirmed",
        message: `Your booking for "${booking.serviceTitle}" on ${scheduledDate} has been confirmed.`,
        priority: "high",
        relatedData: {
          bookingId: booking._id,
        },
        actionButton: {
          text: "View Booking",
          action: "view_booking",
          url: `/bookings/${booking._id}`,
        },
      });
    } catch (error) {
      console.error("Error creating booking confirmed notification:", error);
      throw error;
    }
  }

  // ============================================
  // PROVIDER NOTIFICATIONS
  // ============================================

  static async createProviderNotification(providerId, type, data) {
    try {
      const notificationData = {
        providerId,
        type,
        title: data.title,
        message: data.message,
        priority: data.priority || "medium",
        relatedData: data.relatedData || {},
        actionButton: data.actionButton || null,
      };

      return await ProviderNotification.create(notificationData);
    } catch (error) {
      console.error("Error creating provider notification:", error);
      throw error;
    }
  }

  static async createNewBookingNotification(providerId, booking, user) {
    try {
      return await ProviderNotification.createNewBookingNotification(
        providerId,
        booking,
        user
      );
    } catch (error) {
      console.error("Error creating new booking notification:", error);
      throw error;
    }
  }

  static async createReviewReceivedNotification(providerId, review, user) {
    try {
      return await ProviderNotification.createReviewReceivedNotification(
        providerId,
        review,
        user
      );
    } catch (error) {
      console.error("Error creating review received notification:", error);
      throw error;
    }
  }

  // ============================================
  // ADMIN NOTIFICATIONS
  // ============================================

  static async createAdminNotification(data) {
    try {
      // Get all active admins
      const admins = await Admin.find({ isActive: true }, "_id");

      if (admins.length === 0) {
        console.warn("No active admins found to send notification");
        return [];
      }

      // Create notification for each admin
      const notifications = [];
      for (const admin of admins) {
        const notificationData = {
          ...data,
          adminId: admin._id,
        };

        const notification = await AdminNotification.create(notificationData);
        notifications.push(notification);
      }

      return notifications;
    } catch (error) {
      console.error("Error creating admin notification:", error);
      throw error;
    }
  }

  static async createNewUserNotification(adminId, user) {
    try {
      return await AdminNotification.createNewUserNotification(adminId, user);
    } catch (error) {
      console.error("Error creating new user notification:", error);
      throw error;
    }
  }

  static async createProviderVerificationRequest(adminId, provider) {
    try {
      return await AdminNotification.createProviderVerificationRequest(
        adminId,
        provider
      );
    } catch (error) {
      console.error("Error creating provider verification request:", error);
      throw error;
    }
  }

  static async createSystemErrorNotification(adminId, error, module) {
    try {
      return await AdminNotification.createSystemErrorNotification(
        adminId,
        error,
        module
      );
    } catch (error) {
      console.error("Error creating system error notification:", error);
      throw error;
    }
  }

  // ============================================
  // BULK OPERATIONS
  // ============================================

  // Notify all admins
  static async notifyAllAdmins(notificationData) {
    try {
      const { Admin } = await import("../admin/schema/admin.model.js");
      const admins = await Admin.find({ isActive: true }).select("_id");

      const notifications = admins.map((admin) => ({
        ...notificationData,
        adminId: admin._id,
      }));

      return await AdminNotification.insertMany(notifications);
    } catch (error) {
      console.error("Error notifying all admins:", error);
      throw error;
    }
  }

  // Check for expiring coupons and create reminders
  static async checkAndCreateCouponExpiryReminders() {
    try {
      const { LoyaltyCoupon } = await import(
        "../loyalty/schema/loyaltyCoupon.model.js"
      );

      // Find coupons expiring in 24 hours that haven't been used and haven't had reminders sent
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const dayAfterTomorrow = new Date();
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);

      const expiringCoupons = await LoyaltyCoupon.find({
        expiresAt: {
          $gte: tomorrow,
          $lt: dayAfterTomorrow,
        },
        isUsed: false,
        isActivated: true, // Only notify for activated coupons
      }).populate("userId", "_id");

      const reminders = [];
      for (const coupon of expiringCoupons) {
        // Check if reminder already sent
        const existingReminder = await UserNotification.findOne({
          userId: coupon.userId._id,
          type: "coupon_expiry_reminder",
          "relatedData.couponId": coupon._id,
        });

        if (!existingReminder) {
          const reminder = await this.createCouponExpiryReminder(
            coupon.userId._id,
            coupon
          );
          reminders.push(reminder);
        }
      }

      console.log(`Created ${reminders.length} coupon expiry reminders`);
      return reminders;
    } catch (error) {
      console.error(
        "Error checking and creating coupon expiry reminders:",
        error
      );
      throw error;
    }
  }

  // ============================================
  // CLEANUP OPERATIONS
  // ============================================

  // Clean up expired notifications
  static async cleanupExpiredNotifications() {
    try {
      const now = new Date();

      const userDeleted = await UserNotification.deleteMany({
        expiresAt: { $lt: now },
      });

      const providerDeleted = await ProviderNotification.deleteMany({
        expiresAt: { $lt: now },
      });

      const adminDeleted = await AdminNotification.deleteMany({
        expiresAt: { $lt: now },
      });

      console.log(
        `Cleaned up expired notifications: ${userDeleted.deletedCount} user, ${providerDeleted.deletedCount} provider, ${adminDeleted.deletedCount} admin`
      );

      return {
        userDeleted: userDeleted.deletedCount,
        providerDeleted: providerDeleted.deletedCount,
        adminDeleted: adminDeleted.deletedCount,
      };
    } catch (error) {
      console.error("Error cleaning up expired notifications:", error);
      throw error;
    }
  }
}

export default NotificationService;
