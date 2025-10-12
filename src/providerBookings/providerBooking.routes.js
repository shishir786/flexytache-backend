import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  acceptBooking,
  cancelBooking,
  completeService,
  generateServiceOTP,
  getBookingDetails,
  getBookingStats,
  getProviderBookings,
  getProviderEarnings,
  getUserRevisedOffers,
  markProviderCompleted,
  rejectBooking,
  resendServiceOTP,
  respondToRevisedOffer,
  sendRevisedOffer,
  startService,
} from "./providerBooking.controller.js";

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// Booking management routes
router.route("/").get(getProviderBookings); // Get all bookings for provider
router.route("/stats").get(getBookingStats); // Get booking statistics
router.route("/earnings").get(getProviderEarnings); // Get provider earnings summary

// Individual booking operations
router.route("/:bookingId").get(getBookingDetails); // Get specific booking details
router.route("/:bookingId/accept").patch(acceptBooking); // Accept booking request
router.route("/:bookingId/reject").patch(rejectBooking); // Reject booking request
router.route("/:bookingId/cancel").patch(cancelBooking); // Cancel booking

// Service operations
router.route("/:bookingId/start").patch(startService); // Start service with OTP
router.route("/:bookingId/generate-otp").post(generateServiceOTP); // Generate OTP for service
router.route("/:bookingId/resend-otp").post(resendServiceOTP); // Resend OTP for service
router
  .route("/:bookingId/complete")
  .patch(upload.array("serviceImages", 10), completeService); // Complete service
router.route("/:bookingId/mark-complete").patch(markProviderCompleted); // Mark as complete by provider

// Revised offer operations
router.route("/:bookingId/send-revised-offer").post(sendRevisedOffer); // Send revised offer (provider)
router.route("/:bookingId/revised-offer").get(getUserRevisedOffers); // Get specific booking's revised offer (user)
router.route("/:bookingId/respond-revised-offer").patch(respondToRevisedOffer); // Respond to revised offer (user)

export default router;
