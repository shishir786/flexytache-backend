import { Router } from "express";
import {
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import {
  createServiceCategory,
  deleteServiceCategory,
  getAllServiceCategories,
  getServiceCategory,
  reorderCategories,
  toggleCategoryStatus,
  updateServiceCategory,
} from "./serviceCategory.controller.js";

const router = Router();

// Public routes
router.route("/").get(getAllServiceCategories);
router.route("/:identifier").get(getServiceCategory); // Can be ID or slug

// Protected routes (Admin only)
router.use(verifyAdminJWT); // All routes below require admin authentication

router
  .route("/")
  .post(requirePermission("manage_categories"), createServiceCategory);
router
  .route("/:id")
  .put(requirePermission("manage_categories"), updateServiceCategory);
router
  .route("/:id")
  .delete(requirePermission("manage_categories"), deleteServiceCategory);
router
  .route("/:id/toggle-status")
  .patch(requirePermission("manage_categories"), toggleCategoryStatus);
router
  .route("/reorder")
  .post(requirePermission("manage_categories"), reorderCategories);

export default router;
