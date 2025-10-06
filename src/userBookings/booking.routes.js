import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";

import {
  addBookingRating,
  cancelBooking,
  createBooking,
  getBookingById,
  getCancellationReasons,
  getUserBookings,
  markBookingCompleted,
  updateBookingStatus,
} from "./booking.controller.js";

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// User booking routes
router.route("/").get(getUserBookings);
router.route("/service/:serviceId").post(createBooking); // Create booking for a specific service
router.route("/cancellation-reasons").get(getCancellationReasons);

// Booking management routes
router.route("/:bookingId").get(getBookingById).patch(cancelBooking); // Changed from /:bookingId/cancel

router.route("/:bookingId/status").patch(updateBookingStatus); // Kept separate as it's provider-only
router.route("/:bookingId/rating").post(addBookingRating);
router.route("/:bookingId/complete").patch(markBookingCompleted); // Added route for user completion

export default router;
