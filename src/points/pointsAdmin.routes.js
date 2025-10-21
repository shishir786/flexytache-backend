import { Router } from "express";
import {
  getCommissionStats,
  getPointsConfig,
  getPointsStats,
  updatePointsConfig,
} from "./pointsAdmin.controller.js";

const router = Router();

// Note: verifyAdminJWT is applied in the main admin router,
// so it's not needed here again.

router.route("/config").get(getPointsConfig).put(updatePointsConfig);
// Manual adjustments have been disabled
router.route("/stats").get(getPointsStats);
router.route("/commission-stats").get(getCommissionStats);

export default router;
