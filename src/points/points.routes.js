import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
} from "./points.controller.js";
import {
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

// Admin routes (require admin role)
router.route("/admin/config").get(verifyJWT, getPointsConfig);
router.route("/admin/config").put(verifyJWT, updatePointsConfig);
router.route("/admin/adjust").post(verifyJWT, manualPointAdjustment);
router.route("/admin/stats").get(verifyJWT, getPointsStats);

export default router;
