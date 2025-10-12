import { Router } from "express";
import {
  requireAnyPermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createProviderProject,
  deleteProviderProject,
  getAllProjects,
  getMyProjects,
  getProviderProject,
  getProviderProjects,
  updateProviderProject,
} from "./providerProjects.controller.js";

const router = Router();

// =======================================================
// Public Routes (Anyone can view)
// =======================================================
router.route("/provider/:providerId").get(getProviderProjects); // Get all projects for a specific provider
router.route("/:id").get(getProviderProject); // Get single project by ID

// =======================================================
// Provider Routes (Require provider authentication)
// =======================================================
router.use(verifyJWT); // Apply authentication middleware for routes below

router
  .route("/")
  .get(getMyProjects) // Get current provider's own projects
  .post(upload.single("projectPhoto"), createProviderProject); // Create new project

router
  .route("/my/:id")
  .patch(upload.single("projectPhoto"), updateProviderProject) // Update own project
  .delete(deleteProviderProject); // Delete own project

// =======================================================
// Admin Routes (Require admin authentication + permissions)
// =======================================================
router
  .route("/admin/all")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    getAllProjects
  ); // Get all projects (admin only)

export default router;
