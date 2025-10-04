import { Router } from "express";
import {
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  adminLogin,
  adminLogout,
  changeAdminPassword,
  createAdmin,
  deleteAdmin,
  getAdminById,
  getAllAdmins,
  getCurrentAdmin,
  toggleAdminStatus,
  updateAdmin,
  updateAdminProfile,
} from "./admin.controller.js";

const router = Router();

// Public routes (no authentication required)
router.route("/login").post(adminLogin);

// Protected routes (admin authentication required)
router.use(verifyAdminJWT); // All routes below require admin authentication

router.route("/logout").post(adminLogout);
router.route("/profile").get(getCurrentAdmin);
router
  .route("/update-profile")
  .patch(
    upload.fields([{ name: "profileImage", maxCount: 1 }]),
    updateAdminProfile
  );
router.route("/change-password").post(changeAdminPassword);

// Admin management routes (require manage_admins permission)
router
  .route("/create")
  .post(
    requirePermission("manage_admins"),
    upload.fields([{ name: "profileImage", maxCount: 1 }]),
    createAdmin
  );

router.route("/all").get(requirePermission("manage_admins"), getAllAdmins);

router
  .route("/update-admin/:adminId")
  .get(requirePermission("manage_admins"), getAdminById)
  .patch(
    requirePermission("manage_admins"),
    upload.fields([{ name: "profileImage", maxCount: 1 }]),
    updateAdmin
  )
  .delete(requirePermission("manage_admins"), deleteAdmin);

router
  .route("/:adminId/toggle-status")
  .patch(requirePermission("manage_admins"), toggleAdminStatus);

export default router;
