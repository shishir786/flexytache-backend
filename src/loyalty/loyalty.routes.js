import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  activateCouponForNextBooking,
  getCouponHistory,
  getLoyaltyProgramInfo,
  getLoyaltyProgress,
  redeemCoupon,
  updateBookingCompletion,
  validateCoupon,
} from "./loyalty.controller.js";

const router = Router();

// Public routes
router.route("/program-info").get(getLoyaltyProgramInfo);

// Protected routes (require authentication)
router.route("/progress").get(verifyJWT, getLoyaltyProgress);
router.route("/booking-completion").post(verifyJWT, updateBookingCompletion);

// Coupon management routes
router.route("/coupons/history").get(verifyJWT, getCouponHistory);
router.route("/coupons/activate").post(verifyJWT, activateCouponForNextBooking);
router.route("/coupons/validate").post(verifyJWT, validateCoupon);
router.route("/coupons/redeem").post(verifyJWT, redeemCoupon);

export default router;
