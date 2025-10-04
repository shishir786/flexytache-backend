import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  currentUser,
  deleteFeatureVideo,
  deleteUser,
  getOwnProviderProfile,
  getProviderProfile,
  updateAvatar,
  updateUser,
  uploadFeatureVideo,
} from "./user.controller.js";

const router = Router();

// secured routes - only user profile management
router.route("/current-user").get(verifyJWT, currentUser);
router.route("/update-user").put(verifyJWT, updateUser);
router
  .route("/update-avatar")
  .put(verifyJWT, upload.single("avatar"), updateAvatar);
router.route("/delete-user").delete(verifyJWT, deleteUser);

// Provider own profile route
router.route("/my-provider-profile").get(verifyJWT, getOwnProviderProfile);

// Provider feature video routes
router
  .route("/upload-feature-video")
  .post(verifyJWT, upload.single("video"), uploadFeatureVideo);
router.route("/delete-feature-video").delete(verifyJWT, deleteFeatureVideo);

// Public provider profile route
router.route("/provider/:providerId").get(getProviderProfile);

export default router;
