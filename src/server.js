import "dotenv/config";
import app from "./app.js";
import { LoyaltyConfig } from "./loyalty/schema/loyaltyConfig.model.js";
import { PointsConfig } from "./points/schema/pointsConfig.model.js";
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

    // Start the subscription scheduler
    startSubscriptionScheduler();

    // Start notification scheduled jobs
    ScheduledJobs.start();

    app.listen(process.env.PORT, () => {
      console.log(`Server is running on port ${process.env.PORT}`);
      console.log(`server url: http://localhost:${process.env.PORT}`);
    });
  })
  .catch((error) => {
    console.log("Error connecting to MongoDB:", error);
  });
