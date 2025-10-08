import { Router } from "express";
import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  confirmPurchase,
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
  transferPointsWithCommission,
} from "./points.controller.js";
import {
  getCommissionStats,
  getPointsConfig,
  getPointsStats,
  manualPointAdjustment,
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

// Admin routes (require admin role)
router.route("/admin/config").get(verifyAdminJWT, getPointsConfig);
router.route("/admin/config").put(verifyAdminJWT, updatePointsConfig);
router.route("/admin/adjust").post(verifyAdminJWT, manualPointAdjustment);
router.route("/admin/stats").get(verifyAdminJWT, getPointsStats);
router.route("/admin/commission-stats").get(verifyAdminJWT, getCommissionStats);

export default router;
