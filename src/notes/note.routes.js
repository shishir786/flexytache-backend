import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createNote,
  getBookingNote,
  getServiceNotes,
} from "./note.controller.js";

const router = Router();

// Public routes
router.route("/service/:serviceId").get(getServiceNotes); // Get notes for a specific service

// Protected routes (authentication required)
router.use(verifyJWT);

// Note operations - only create and get
router.route("/booking/:bookingId").post(upload.single("image"), createNote); // Create note for booking
router.route("/booking/:bookingId").get(getBookingNote); // Get note for a specific booking

export default router;
