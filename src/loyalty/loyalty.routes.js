import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import apiError from "../utility/api-error.js";
import { getCouponHistory, getLoyaltyProgress } from "./loyalty.controller.js";

const router = Router();


const requireUserRole = (req, res, next) => {
  if (req.user?.role !== "user") {
    throw new apiError(403, "This endpoint is available to users only");
  }
  return next();
};

router.route("/progress").get(verifyJWT, requireUserRole, getLoyaltyProgress);
router
  .route("/coupons/history")
  .get(verifyJWT, requireUserRole, getCouponHistory);

export default router;
