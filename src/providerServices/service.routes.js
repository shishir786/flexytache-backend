import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createService,
  deleteService,
  getAllServices,
  getPopularServices,
  getServiceBookings,
  getServiceById,
  getServicesByCategory,
  getServicesByLocation,
  getServicesByProvider,
  getUserServices,
  searchServices,
  updateService,
  updateServiceStatus,
} from "./service.controller.js";

const router = Router();

// Combined root route - GET (public) and POST (protected with middleware)
router
  .route("/")
  .get(getAllServices)
  .post(verifyJWT, upload.single("servicePhoto"), createService);

// Other public routes (no authentication required)
router.route("/popular").get(getPopularServices);
router.route("/search").get(searchServices);
router.route("/location").get(getServicesByLocation);
router.route("/category/:category").get(getServicesByCategory);

// Special route handlers for specific paths that conflict with /:serviceId
// These MUST come before any /:serviceId routes
router.route("/user").get(verifyJWT, getUserServices); // Apply auth middleware only to this route

// Public route: get all services for a provider
router.route("/provider/:providerId").get(getServicesByProvider);

// Public route for individual services (after specific routes)
router.route("/:serviceId").get(getServiceById);

// Apply authentication middleware for remaining protected routes
router.use(verifyJWT);

// Protected parameterized routes
router.route("/:serviceId").patch(upload.single("servicePhoto"), updateService);
router.route("/:serviceId").delete(deleteService);
router.route("/:serviceId/status").patch(updateServiceStatus);
router.route("/:serviceId/bookings").get(getServiceBookings); // Get bookings for a service

export default router;
