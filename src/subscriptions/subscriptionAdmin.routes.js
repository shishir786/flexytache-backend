import { Router } from "express";
import { requireAnyPermission } from "../middlewares/adminAuth.middleware.js";
import {
  adminCancelSubscription,
  getAllSubscriptionConfigs,
  getAllSubscriptions,
  getCurrentPricing,
  getRevenueAnalytics,
  getSubscriptionStatistics,
  initializeDefaultConfigs,
  updateSubscriptionPricing,
} from "./subscriptionAdmin.controller.js";

const router = Router();

// Note: verifyAdminJWT is already applied in the main admin routes

// Configuration management
router
  .route("/configs")
  .get(
    requireAnyPermission("manage_admins", "view_analytics"),
    getAllSubscriptionConfigs
  );
router
  .route("/configs/initialize")
  .post(requireAnyPermission("manage_admins"), initializeDefaultConfigs);

// Pricing management (simplified endpoints for admins)
router
  .route("/pricing")
  .get(
    requireAnyPermission("manage_admins", "view_analytics"),
    getCurrentPricing
  )
  .patch(
    requireAnyPermission("manage_admins", "view_analytics"),
    updateSubscriptionPricing
  );

// Subscription management
router
  .route("/all")
  .get(
    requireAnyPermission("manage_admins", "view_analytics"),
    getAllSubscriptions
  );
router
  .route("/statistics")
  .get(
    requireAnyPermission("manage_admins", "view_analytics"),
    getSubscriptionStatistics
  );
router
  .route("/analytics/revenue")
  .get(
    requireAnyPermission("manage_admins", "view_analytics"),
    getRevenueAnalytics
  );
router
  .route("/:subscriptionId/cancel")
  .patch(requireAnyPermission("manage_admins"), adminCancelSubscription);

export default router;
