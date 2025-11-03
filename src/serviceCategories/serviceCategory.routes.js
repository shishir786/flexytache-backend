import { Router } from "express";
import {
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createServiceCategory,
  deleteServiceCategory,
  getAllServiceCategories,
  getFeaturedServiceCategories,
  getServiceCategory,
  reorderCategories,
  updateServiceCategory,
} from "./serviceCategory.controller.js";

const router = Router();

// Public routes
router.route("/").get(getAllServiceCategories);
// Featured categories (sortOrder 1..6) - used for homepage buttons etc.
router.route("/featured").get(getFeaturedServiceCategories);
router.route("/:identifier").get(getServiceCategory); // Can be ID or slug

// Protected routes (Admin only)
router.use(verifyAdminJWT); // All routes below require admin authentication

router
  .route("/")
  .post(
    requirePermission("manage_categories"),
    upload.fields([{ name: "icon", maxCount: 1 }]),
    createServiceCategory
  );
router
  .route("/:id")
  .patch(
    requirePermission("manage_categories"),
    upload.fields([{ name: "icon", maxCount: 1 }]),
    updateServiceCategory
  );
router
  .route("/:id")
  .delete(requirePermission("manage_categories"), deleteServiceCategory);
router
  .route("/reorder")
  .post(requirePermission("manage_categories"), reorderCategories);

export default router;
