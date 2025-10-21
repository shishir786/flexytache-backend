import { Router } from "express";
import {
  requireAnyPermission,
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload, videoUpload } from "../middlewares/multer.middleware.js";
import {
  currentUser,
  deleteFeatureVideo,
  deleteProviderById,
  deleteUser,
  deleteUserById,
  getAllProviders,
  // Admin functions
  getAllUsers,
  getFeatureVideos,
  getOwnProviderProfile,
  getProviderById,
  getProviderFeatureVideosPublic,
  getProviderProfile,
  getRecommendedProviders,
  getUserById,
  updateAvatar,
  updateProvider,
  updateProviderById,
  updateUser,
  updateUserById,
  uploadFeatureVideo,
} from "./user.controller.js";

const router = Router();

// =======================================================
// Public Routes (No authentication required)
// =======================================================
router.route("/provider/:providerId").get(getProviderProfile);
router
  .route("/provider/:providerId/feature-videos")
  .get(getProviderFeatureVideosPublic);
router.route("/providers").get(getAllProviders); // Get all providers - public access
router.route("/providers/recommended").get(getRecommendedProviders);

// =======================================================
// User Routes (Require user authentication)
// =======================================================
router.use(verifyJWT); // Apply authentication middleware for user routes

// User profile management
router.route("/current-user").get(currentUser);
router.route("/update-user").patch(updateUser);
router.route("/update-provider").patch(updateProvider);
router.route("/update-avatar").patch(upload.single("avatar"), updateAvatar);
router.route("/delete-user").delete(deleteUser);

// Provider own profile route
router.route("/my-provider-profile").get(getOwnProviderProfile);

// Provider feature video routes (Max 3 videos) - 200MB limit
router
  .route("/feature-videos")
  .get(getFeatureVideos) // Get all feature videos
  .post(videoUpload.single("video"), uploadFeatureVideo); // Upload new video with 200MB limit

router.route("/feature-videos/:videoId").delete(deleteFeatureVideo); // Delete specific video

// =======================================================
// Admin Routes (Require admin authentication + specific permissions)
// =======================================================
// User management
router
  .route("/admin/users")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    getAllUsers
  );

// User join ratio per month for a given year (admin only)
router
  .route("/admin/users/ratio")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    async (req, res, next) => {
      try {
        await (
          await import("./user.controller.js")
        ).getUserJoinRatio(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

// Admin: get total users and providers
router
  .route("/admin/users/counts")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    async (req, res, next) => {
      try {
        await (
          await import("./user.controller.js")
        ).getUserAndProviderCounts(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

// Specific user operations (by id) - must come after literal routes above
router
  .route("/admin/users/:userId")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    getUserById
  )
  .patch(verifyAdminJWT, requirePermission("manage_users"), updateUserById)
  .delete(verifyAdminJWT, requirePermission("manage_users"), deleteUserById);

// Provider management
router
  .route("/admin/providers/manage")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    getAllProviders
  );
router
  .route("/admin/providers/:providerId")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_users", "view_users"),
    getProviderById
  )
  .patch(verifyAdminJWT, requirePermission("manage_users"), updateProviderById)
  .delete(
    verifyAdminJWT,
    requirePermission("manage_users"),
    deleteProviderById
  );

export default router;
