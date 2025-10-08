import { Router } from "express";
import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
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
  getProviderProfile,
  getUserById,
  updateAvatar,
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
router.route("/providers").get(getAllProviders); // Get all providers - public access

// =======================================================
// User Routes (Require user authentication)
// =======================================================
router.use(verifyJWT); // Apply authentication middleware for user routes

// User profile management
router.route("/current-user").get(currentUser);
router.route("/update-user").patch(updateUser);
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
// Admin Routes (Require admin authentication)
// =======================================================
// User management
router.route("/admin/users").get(verifyAdminJWT, getAllUsers);
router
  .route("/admin/users/:userId")
  .get(verifyAdminJWT, getUserById)
  .patch(verifyAdminJWT, updateUserById)
  .delete(verifyAdminJWT, deleteUserById);

// Provider management
router.route("/admin/providers/manage").get(verifyAdminJWT, getAllProviders); // Admin view with more details
router
  .route("/admin/providers/:providerId")
  .get(verifyAdminJWT, getProviderById)
  .patch(verifyAdminJWT, updateProviderById)
  .delete(verifyAdminJWT, deleteProviderById);

export default router;
