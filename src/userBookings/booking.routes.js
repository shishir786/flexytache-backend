import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";

import {
  addBookingRating,
  cancelBooking,
  createBooking,
  debugBookingStatus,
  getBookingById,
  getCancellationReasons,
  getUserBookings,
  markBookingCompleted,
  syncLoyaltyProgress,
  updateBookingStatus,
} from "./booking.controller.js";

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// User booking routes
router.route("/").get(getUserBookings);
router.route("/service/:serviceId").post(createBooking); // Create booking for a specific service
router.route("/cancellation-reasons").get(getCancellationReasons);
router.route("/sync-loyalty").post(syncLoyaltyProgress); // One-time sync for existing bookings
router.route("/debug-status").get(debugBookingStatus); // Debug endpoint to check booking status

// Booking management routes
router.route("/:bookingId").get(getBookingById).patch(cancelBooking); // Changed from /:bookingId/cancel

router.route("/:bookingId/status").patch(updateBookingStatus); // Kept separate as it's provider-only
router.route("/:bookingId/rating").post(addBookingRating);
router.route("/:bookingId/complete").patch(markBookingCompleted); // Added route for user completion

export default router;
