import cron from "node-cron";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import { Subscription } from "./schema/subscription.model.js";

// Function to process expired subscriptions
const processExpiredSubscriptions = async () => {
  try {
    console.log("🔄 Starting subscription expiration check...");

    // Find all expired subscriptions
    const expiredSubscriptions = await Subscription.findExpiredSubscriptions();

    if (expiredSubscriptions.length === 0) {
      console.log("✅ No expired subscriptions found");
      return;
    }

    console.log(
      `📝 Found ${expiredSubscriptions.length} expired subscriptions to process`
    );

    let processedCount = 0;
    let errorCount = 0;

    for (const subscription of expiredSubscriptions) {
      try {
        // Update subscription status to expired
        subscription.status = "expired";
        await subscription.save();

        // Update user's premium membership status
        const UserModel = subscription.userType === "user" ? User : Provider;
        const user = await UserModel.findById(subscription.user);

        if (user && user.isPremiumMember) {
          await user.deactivatePremiumMembership();
          console.log(
            `👤 Deactivated premium membership for ${subscription.userType}: ${user.fullname} (${user.email})`
          );
        }

        processedCount++;
      } catch (error) {
        console.error(
          `❌ Error processing subscription ${subscription._id}:`,
          error.message
        );
        errorCount++;
      }
    }

    console.log(`✅ Subscription expiration check completed:`);
    console.log(`   - Processed: ${processedCount}`);
    console.log(`   - Errors: ${errorCount}`);
  } catch (error) {
    console.error("❌ Error in subscription expiration check:", error.message);
  }
};

// Function to send expiration warnings (3 days, 1 day before expiry)
const sendExpirationWarnings = async () => {
  try {
    console.log("📧 Checking for subscriptions nearing expiration...");

    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);

    // Find subscriptions expiring in 3 days
    const expiringIn3Days = await Subscription.find({
      status: "active",
      endDate: {
        $gte: threeDaysFromNow,
        $lt: new Date(threeDaysFromNow.getTime() + 24 * 60 * 60 * 1000),
      },
    }).populate("user", "fullname email");

    // Find subscriptions expiring in 1 day
    const expiringIn1Day = await Subscription.find({
      status: "active",
      endDate: {
        $gte: oneDayFromNow,
        $lt: new Date(oneDayFromNow.getTime() + 24 * 60 * 60 * 1000),
      },
    }).populate("user", "fullname email");

    if (expiringIn3Days.length > 0) {
      console.log(
        `⚠️  Found ${expiringIn3Days.length} subscriptions expiring in 3 days`
      );
      // TODO: Implement email notification service here
      // Example: await emailService.sendExpirationWarning(user, subscription, 3);
    }

    if (expiringIn1Day.length > 0) {
      console.log(
        `🚨 Found ${expiringIn1Day.length} subscriptions expiring in 1 day`
      );
      // TODO: Implement email notification service here
      // Example: await emailService.sendExpirationWarning(user, subscription, 1);
    }

    console.log("✅ Expiration warning check completed");
  } catch (error) {
    console.error("❌ Error in expiration warning check:", error.message);
  }
};

// Function to generate subscription reports
const generateSubscriptionReports = async () => {
  try {
    console.log("📊 Generating daily subscription reports...");

    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

    // Get daily statistics
    const dailyStats = await Subscription.aggregate([
      {
        $match: {
          createdAt: {
            $gte: yesterday,
            $lt: today,
          },
        },
      },
      {
        $group: {
          _id: "$userType",
          newSubscriptions: { $sum: 1 },
          totalRevenue: { $sum: "$amount" },
        },
      },
    ]);

    // Get active subscriptions count
    const activeSubscriptions = await Subscription.countDocuments({
      status: "active",
      endDate: { $gt: new Date() },
    });

    console.log("📈 Daily Subscription Report:");
    console.log(`   - Active subscriptions: ${activeSubscriptions}`);

    dailyStats.forEach((stat) => {
      console.log(
        `   - New ${stat._id} subscriptions: ${stat.newSubscriptions}`
      );
      console.log(`   - ${stat._id} revenue: €${stat.totalRevenue.toFixed(2)}`);
    });

    // TODO: Send report to admin email or store in database
    // Example: await emailService.sendDailyReport(dailyStats);
  } catch (error) {
    console.error("❌ Error generating subscription reports:", error.message);
  }
};

// Cron job configurations
const startSubscriptionScheduler = () => {
  console.log("🚀 Starting subscription scheduler...");

  // Check for expired subscriptions every hour
  cron.schedule("0 * * * *", () => {
    console.log("⏰ Running hourly subscription expiration check...");
    processExpiredSubscriptions();
  });

  // Send expiration warnings daily at 9 AM
  cron.schedule("0 9 * * *", () => {
    console.log("⏰ Running daily expiration warning check...");
    sendExpirationWarnings();
  });

  // Generate daily reports at midnight
  cron.schedule("0 0 * * *", () => {
    console.log("⏰ Running daily subscription report generation...");
    generateSubscriptionReports();
  });

  console.log("✅ Subscription scheduler started successfully");
  console.log("   - Expiration check: Every hour");
  console.log("   - Warning check: Daily at 9 AM");
  console.log("   - Report generation: Daily at midnight");
};

// Function to stop all scheduled jobs
const stopSubscriptionScheduler = () => {
  cron.getTasks().forEach((task) => {
    task.stop();
  });
  console.log("🛑 Subscription scheduler stopped");
};

// Manual function to check subscriptions immediately
const checkSubscriptionsNow = async () => {
  console.log("🔄 Manual subscription check initiated...");
  await processExpiredSubscriptions();
  await sendExpirationWarnings();
  await generateSubscriptionReports();
  console.log("✅ Manual subscription check completed");
};

export {
  checkSubscriptionsNow,
  generateSubscriptionReports,
  processExpiredSubscriptions,
  sendExpirationWarnings,
  startSubscriptionScheduler,
  stopSubscriptionScheduler,
};
