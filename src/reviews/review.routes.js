import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  createReview,
  getProviderReviews,
  getServiceReviews,
  getTopReviews,
} from "./review.controller.js";

const router = Router();

// Public routes
router.route("/service/:serviceId").get(getServiceReviews); // Get reviews for a specific service
router.route("/provider/:providerId").get(getProviderReviews); // Get reviews for a provider
router.route("/top").get(getTopReviews); // Public: top highly-rated reviews across platform

// Protected routes (authentication required)
router.use(verifyJWT);

// User review management
router.route("/booking/:bookingId").post(createReview); // Create a new review for a booking

export default router;
