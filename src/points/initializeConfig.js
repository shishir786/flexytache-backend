import { PointsConfig } from "./schema/pointsConfig.model.js";

// Initialize default points configuration
export const initializePointsConfig = async (adminId) => {
  try {
    // Check if configuration already exists
    const existingConfig = await PointsConfig.findOne({ isActive: true });

    if (existingConfig) {
      console.log("Points configuration already exists");
      return existingConfig;
    }

    // Create default configuration matching the admin dashboard image
    const defaultConfig = await PointsConfig.create({
      costPerPoint: 1, // 1 point = €1 (as shown in conversion rate)
      currency: "EUR",
      packages: [
        {
          id: 1,
          points: 5,
          cost: 5,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 2,
          points: 100,
          cost: 95,
          bonusLogic: "+5% extra",
          bonusPoints: 5,
          popular: false,
        },
        {
          id: 3,
          points: 500,
          cost: 450,
          bonusLogic: "+10% extra",
          bonusPoints: 50,
          popular: true,
        },
      ],
      allowManualAdjustments: true,
      adjustmentReasons: [
        "Referral",
        "Bonus",
        "Refund",
        "Promotion",
        "Customer Service",
      ],
      lastUpdatedBy: adminId,
      isActive: true,
    });

    console.log("Default points configuration created successfully");
    return defaultConfig;
  } catch (error) {
    console.error("Error initializing points configuration:", error);
    throw error;
  }
};
