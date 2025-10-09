import cron from "node-cron";
import NotificationService from "../notifications/notification.service.js";

class ScheduledJobs {
  static start() {
    console.log("Starting scheduled jobs...");

    // Check for expiring coupons every day at 9 AM
    cron.schedule("0 9 * * *", async () => {
      console.log("Running daily coupon expiry reminder check...");
      try {
        await NotificationService.checkAndCreateCouponExpiryReminders();
      } catch (error) {
        console.error("Error in coupon expiry reminder job:", error);
      }
    });

    // Clean up expired notifications every Sunday at 2 AM
    cron.schedule("0 2 * * 0", async () => {
      console.log("Running weekly notification cleanup...");
      try {
        await NotificationService.cleanupExpiredNotifications();
      } catch (error) {
        console.error("Error in notification cleanup job:", error);
      }
    });

    console.log("Scheduled jobs started successfully");
  }

  // Manual trigger for testing
  static async runCouponExpiryCheck() {
    console.log("Manually running coupon expiry reminder check...");
    try {
      const reminders =
        await NotificationService.checkAndCreateCouponExpiryReminders();
      console.log(`Created ${reminders.length} expiry reminders`);
      return reminders;
    } catch (error) {
      console.error("Error in manual coupon expiry check:", error);
      throw error;
    }
  }

  static async runNotificationCleanup() {
    console.log("Manually running notification cleanup...");
    try {
      const result = await NotificationService.cleanupExpiredNotifications();
      console.log("Cleanup completed:", result);
      return result;
    } catch (error) {
      console.error("Error in manual notification cleanup:", error);
      throw error;
    }
  }
}

export default ScheduledJobs;
