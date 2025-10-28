import { Router } from "express";
import {
  requireAnyPermission,
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  confirmPurchase,
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
  getPurchaseStatus,
  transferPointsWithCommission,
} from "./points.controller.js";
import {
  getCommissionStats,
  getPointsConfig,
  getPointsStats,
  updatePointsConfig,
} from "./pointsAdmin.controller.js";

const router = Router();

// Public routes
router.route("/pricing").get(getPointsPricing);

// Protected routes (require authentication)
router.route("/balance").get(verifyJWT, getPointsBalance);
router.route("/purchase").post(verifyJWT, purchasePoints);
router.route("/confirm-purchase").post(verifyJWT, confirmPurchase);
router
  .route("/transfer-commission")
  .post(verifyJWT, transferPointsWithCommission);

// Purchase status (poll after redirect)
router.route("/status").get(verifyJWT, getPurchaseStatus);

// Admin routes (require admin role + appropriate permissions)
router
  .route("/admin/config")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_settings", "view_settings"),
    getPointsConfig
  );
router
  .route("/admin/config")
  .put(
    verifyAdminJWT,
    requirePermission("manage_settings"),
    updatePointsConfig
  );
// Note: admin manual adjustment route has been removed because manual adjustments are disabled
router
  .route("/admin/stats")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getPointsStats
  );
router
  .route("/admin/commission-stats")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getCommissionStats
  );

export default router;
