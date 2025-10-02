import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";

import {
  addBookingRating,
  cancelBooking,
  createBooking,
  getBookingById,
  getCancellationReasons,
  getProviderBookings,
  getUserBookings,
  updateBookingStatus,
} from "./booking.controller.js";

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// User booking routes
router.route("/").post(createBooking);
router.route("/user").get(getUserBookings);
router.route("/cancellation-reasons").get(getCancellationReasons);
router.route("/:bookingId").get(getBookingById);

// Booking management routes
router.route("/:bookingId/status").patch(updateBookingStatus);
router.route("/:bookingId/cancel").patch(cancelBooking);
router.route("/:bookingId/rating").post(addBookingRating);

// Provider booking routes
router.route("/provider/bookings").get(getProviderBookings);

export default router;
