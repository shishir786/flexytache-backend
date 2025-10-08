import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  cancelSubscription,
  checkPremiumStatus,
  getMySubscription,
  getMySubscriptionHistory,
  getSubscriptionPricing,
  getSubscriptionStats,
  renewSubscription,
  subscribeToPremium,
} from "./subscription.controller.js";

const router = Router();

// Public routes
router.route("/pricing").get(getSubscriptionPricing);

// Protected routes (require authentication)
router.use(verifyJWT); // Apply authentication middleware to all routes below

// Subscription management routes
router.route("/subscribe").post(subscribeToPremium);
router.route("/my-subscription").get(getMySubscription);
router.route("/history").get(getMySubscriptionHistory);
router.route("/cancel").patch(cancelSubscription);
router.route("/status").get(checkPremiumStatus);
router.route("/renew").patch(renewSubscription);
router.route("/stats").get(getSubscriptionStats);

export default router;
