import "dotenv/config";
import { Admin } from "./admin/schema/admin.model.js";
import { AdminSettings } from "./admin/schema/adminSettings.model.js";
import app from "./app.js";
import { LoyaltyConfig } from "./loyalty/schema/loyaltyConfig.model.js";
import { PointsConfig } from "./points/schema/pointsConfig.model.js";
import { connectSocket } from "./socket/socket.Connection.js";
import { SubscriptionConfig } from "./subscriptions/schema/subscriptionConfig.model.js";
import { startSubscriptionScheduler } from "./subscriptions/subscriptionScheduler.js";
import connectDB from "./utility/db-connect.js";
import ScheduledJobs from "./utility/scheduledJobs.js";

connectDB()
  .then(async () => {
    // Initialize default points configuration if it doesn't exist
    await PointsConfig.initializeDefaultConfiguration();
    console.log("✅ Points configuration initialized");

    // Initialize default loyalty program configuration if it doesn't exist
    await LoyaltyConfig.initializeDefaultConfiguration();
    console.log("✅ Loyalty program configuration initialized");

    // Initialize default subscription configurations if they don't exist
    await SubscriptionConfig.initializeDefaultPricing();
    console.log("✅ Subscription configurations initialized");

    // Initialize admin settings if any admin exists (to avoid creating admin unnecessarily)
    const anyAdmin = await Admin.findOne();
    if (anyAdmin) {
      await AdminSettings.initializeDefaults(anyAdmin._id);
      console.log("✅ Admin settings initialized");
    } else {
      console.log(
        "ℹ️  No admin found. Admin settings will be initialized when first admin is created."
      );
    }

    // Start the subscription scheduler
    startSubscriptionScheduler();

    // Start notification scheduled jobs
    ScheduledJobs.start();

    let server;

    server = app.listen(process.env.PORT, () => {
      // console.log(`navuboy app listening on port ${config.port}`);
      console.log(`Server listening http://localhost:${process.env.PORT}`);
    });

    connectSocket(server);
  })
  .catch((error) => {
    console.log("Error connecting to MongoDB:", error);
  });
