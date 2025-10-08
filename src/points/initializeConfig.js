import mongoose from "mongoose";
import { PointsConfig } from "./schema/pointsConfig.model.js";

// Initialize default points configuration automatically
export const initializePointsConfig = async () => {
  try {
    // Check if configuration already exists
    const existingConfig = await PointsConfig.findOne({ isActive: true });

    if (existingConfig) {
      console.log("Points configuration already exists");
      return existingConfig;
    }

    // Create default configuration automatically without admin requirement
    const defaultConfig = await PointsConfig.create({
      costPerPoint: 1, // 1 point = €1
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
          points: 10,
          cost: 10,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 3,
          points: 50,
          cost: 50,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 4,
          points: 250,
          cost: 250,
          bonusLogic: "+5 bonus points",
          bonusPoints: 5,
          popular: true,
        },
        {
          id: 5,
          points: 500,
          cost: 500,
          bonusLogic: "+15 bonus points",
          bonusPoints: 15,
          popular: false,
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
      lastUpdatedBy: new mongoose.Types.ObjectId(), // System-generated for automatic initialization
      isActive: true,
    });

    console.log(
      "Default points configuration created automatically - Ready for admin customization"
    );
    return defaultConfig;
  } catch (error) {
    console.error("Error initializing points configuration:", error);
    throw error;
  }
};
