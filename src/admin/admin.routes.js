import { Router } from "express";
import loyaltyAdminRouter from "../loyalty/loyaltyAdmin.routes.js";
import {
  requireAnyPermission,
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import subscriptionAdminRouter from "../subscriptions/subscriptionAdmin.routes.js";
import {
  adminLogin,
  adminLogout,
  changeAdminPassword,
  createAdmin,
  deleteAdmin,
  forgotAdminPassword,
  getAdminById,
  getAllAdmins,
  getCurrentAdmin,
  resetAdminPassword,
  resendAdminResetOTP,
  toggleAdminStatus,
  updateAdmin,
  updateAdminProfile,
  verifyAdminResetOTP,
  exportAllUsers,
  exportAllProviders,
} from "./admin.controller.js";

const router = Router();

// Public routes (no authentication required)
router.route("/login").post(adminLogin);

// Password reset routes
router.route("/forgot-password").post(forgotAdminPassword);
router.route("/verify-reset-otp").post(verifyAdminResetOTP);
router.route("/reset-password").post(resetAdminPassword);
// Resend OTP for admin password reset
router.route("/resend-reset-otp").post(resendAdminResetOTP);

// Protected routes (admin authentication required)
router.use(verifyAdminJWT); // All routes below require admin authentication

router.route("/logout").post(adminLogout);

// Routes for the currently authenticated admin's own profile
router
  .route("/me")
  .get(getCurrentAdmin)
  .patch(
    upload.fields([{ name: "profileImage", maxCount: 1 }]),
    updateAdminProfile
  );
router.route("/me/change-password").post(changeAdminPassword);

// Admin management routes (require specific permissions)
router.route("/create").post(
  requirePermission("create_admin"), // Only super_admin has this permission
  upload.fields([{ name: "profileImage", maxCount: 1 }]),
  createAdmin
);

router
  .route("/all")
  .get(requireAnyPermission("manage_admins", "view_admins"), getAllAdmins);

// Export endpoints (admin)
router
  .route("/export/users")
  .get(requireAnyPermission("manage_admins", "view_admins"), exportAllUsers);
router
  .route("/export/providers")
  .get(
    requireAnyPermission("manage_admins", "view_admins"),
    exportAllProviders
  );

router
  .route("/:adminId")
  .get(requireAnyPermission("manage_admins", "view_admins"), getAdminById)
  .patch(
    requirePermission("manage_admins"), // Only super_admin can manage other admins
    upload.fields([{ name: "profileImage", maxCount: 1 }]),
    updateAdmin
  )
  .delete(requirePermission("delete_admin"), deleteAdmin); // Only super_admin can delete

router.route("/:adminId/toggle-status").patch(
  requirePermission("manage_admins"), // Only super_admin can toggle admin status
  toggleAdminStatus
);

// Subscription management routes
router.use("/subscriptions", subscriptionAdminRouter);
// Loyalty configuration (admin)
router.use("/loyalty", loyaltyAdminRouter);

export default router;
