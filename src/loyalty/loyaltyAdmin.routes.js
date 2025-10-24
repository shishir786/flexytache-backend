import { Router } from "express";
import { requirePermission } from "../middlewares/adminAuth.middleware.js";
import {
  getLoyaltyConfig,
  updateLoyaltyConfig,
} from "./loyaltyAdmin.controller.js";

const router = Router();

// Note: admin authentication (verifyAdminJWT) is applied by the main admin router
// Only admins with the 'manage_loyalty' permission can update the config.
router
  .route("/config")
  .get(getLoyaltyConfig)
  .put(requirePermission("manage_loyalty"), updateLoyaltyConfig);

export default router;
