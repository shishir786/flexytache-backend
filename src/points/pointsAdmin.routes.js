import { Router } from "express";
import {
  getCommissionStats,
  getPointsConfig,
  getPointsStats,
  manualPointAdjustment,
  updatePointsConfig,
} from "./pointsAdmin.controller.js";

const router = Router();

// Note: verifyAdminJWT is applied in the main admin router,
// so it's not needed here again.

router.route("/config").get(getPointsConfig).put(updatePointsConfig);
router.route("/adjust").post(manualPointAdjustment);
router.route("/stats").get(getPointsStats);
router.route("/commission-stats").get(getCommissionStats);

export default router;
