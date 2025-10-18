import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refreshAccessToken,
  registerUser,
  resendResetOTP,
  resetPassword,
  testEmail,
  upgradeToProvider,
  verifyResetOTP,
} from "./auth.controller.js";

const router = Router();

// Public routes (no authentication required)
router
  .route("/register")
  .post(upload.fields([{ name: "avatar", maxCount: 1 }]), registerUser);

router.route("/login").post(login);
router.route("/refresh-token").post(refreshAccessToken);

// Password reset routes (public)
router.route("/forgot-password").post(forgotPassword);
router.route("/resend-reset-otp").post(resendResetOTP);
router.route("/verify-reset-otp").post(verifyResetOTP);
router.route("/reset-password").post(resetPassword);

// Email test route (for debugging)
router.route("/test-email").post(testEmail);

// Protected routes (authentication required)
router.use(verifyJWT);

router.route("/upgrade-to-provider").post(upgradeToProvider);
router.route("/logout").post(logout);
router.route("/change-password").post(changePassword);
router.route("/me").get(getCurrentUser);

export default router;
