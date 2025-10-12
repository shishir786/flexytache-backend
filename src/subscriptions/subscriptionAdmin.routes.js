import { Router } from "express";
import {
  requireAnyPermission,
  requirePermission,
} from "../middlewares/adminAuth.middleware.js";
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
    requireAnyPermission("manage_settings", "view_settings"),
    getAllSubscriptionConfigs
  );
router
  .route("/configs/initialize")
  .post(requirePermission("manage_settings"), initializeDefaultConfigs);

// Pricing management (simplified endpoints for admins)
router
  .route("/pricing")
  .get(
    requireAnyPermission("manage_settings", "view_settings"),
    getCurrentPricing
  )
  .patch(requirePermission("manage_settings"), updateSubscriptionPricing);

// Subscription management
router
  .route("/all")
  .get(
    requireAnyPermission("manage_payments", "view_payments"),
    getAllSubscriptions
  );
router
  .route("/statistics")
  .get(
    requireAnyPermission("view_analytics", "manage_payments"),
    getSubscriptionStatistics
  );
router
  .route("/analytics/revenue")
  .get(
    requireAnyPermission("view_analytics", "manage_payments"),
    getRevenueAnalytics
  );
router
  .route("/:subscriptionId/cancel")
  .patch(requirePermission("manage_payments"), adminCancelSubscription);

export default router;
