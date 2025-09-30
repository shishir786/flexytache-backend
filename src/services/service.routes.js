import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createService,
  deleteService,
  getAllServices,
  getPopularServices,
  getServiceById,
  getServicesByCategory,
  getServicesByLocation,
  getUserServices,
  searchServices,
  updateService,
} from "./service.controller.js";

const router = Router();

// Public routes (no authentication required)
router.route("/").get(getAllServices);
router.route("/popular").get(getPopularServices);
router.route("/search").get(searchServices);
router.route("/location").get(getServicesByLocation);
router.route("/category/:category").get(getServicesByCategory);
router.route("/:serviceId").get(getServiceById);

// Protected routes (authentication required)
router.use(verifyJWT);

// Service creation and management
router
  .route("/")
  .post(upload.fields([{ name: "images", maxCount: 5 }]), createService);

router.route("/user").get(getUserServices);

router
  .route("/:serviceId")
  .patch(upload.fields([{ name: "images", maxCount: 5 }]), updateService);

router.route("/:serviceId").delete(deleteService);

export default router;
