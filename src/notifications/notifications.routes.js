import express from "express";
import {
  deleteUserNotification,
  getAdminNotifications,
  getProviderNotifications,
  getUserNotifications,
  markAdminNotificationAsRead,
  markAllUserNotificationsAsRead,
  markProviderNotificationAsRead,
  markUserNotificationAsRead,
} from "./notifications.controller.js";

import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

// ============================================
// USER NOTIFICATION ROUTES
// ============================================

// Get user notifications
router.get("/user", verifyJWT, getUserNotifications);

// Mark user notification as read
router.patch(
  "/user/:notificationId/read",
  verifyJWT,
  markUserNotificationAsRead
);

// Mark all user notifications as read
router.patch("/user/read-all", verifyJWT, markAllUserNotificationsAsRead);

// Delete user notification
router.delete("/user/:notificationId", verifyJWT, deleteUserNotification);

// ============================================
// PROVIDER NOTIFICATION ROUTES
// ============================================

// Get provider notifications
router.get("/provider", verifyJWT, getProviderNotifications);

// Mark provider notification as read
router.patch(
  "/provider/:notificationId/read",
  verifyJWT,
  markProviderNotificationAsRead
);

// ============================================
// ADMIN NOTIFICATION ROUTES
// ============================================

// Get admin notifications
router.get("/admin", verifyAdminJWT, getAdminNotifications);

// Mark admin notification as read
router.patch(
  "/admin/:notificationId/read",
  verifyAdminJWT,
  markAdminNotificationAsRead
);

export default router;
