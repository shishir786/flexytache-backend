import AdminNotification from "./schema/adminNotification.model.js";
import ProviderNotification from "./schema/providerNotification.model.js";
import UserNotification from "./schema/userNotification.model.js";

// ============================================
// USER NOTIFICATIONS
// ============================================

// Get user notifications with pagination
const getUserNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;

    // Only allow users (not providers) to access user notifications
    if (userRole !== "user") {
      return res.status(403).json({
        success: false,
        message: "Access denied. User role required.",
      });
    }

    const { page = 1, limit = 20, isRead } = req.query;

    const filter = { userId };
    if (isRead !== undefined) {
      filter.isRead = isRead === "true";
    }

    const notifications = await UserNotification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate("relatedData.couponId", "title discountValue expiresAt")
      .populate("relatedData.bookingId", "bookingDate status");

    const totalNotifications = await UserNotification.countDocuments(filter);
    const unreadCount = await UserNotification.countDocuments({
      userId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      data: {
        notifications,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalNotifications / limit),
          totalNotifications,
          unreadCount,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching user notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
};

// Mark user notification as read
const markUserNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user._id;

    const notification = await UserNotification.findOne({
      _id: notificationId,
      userId,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    await notification.markAsRead();

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
    });
  }
};

// Mark all user notifications as read
const markAllUserNotificationsAsRead = async (req, res) => {
  try {
    const userId = req.user._id;

    await UserNotification.updateMany(
      { userId, isRead: false },
      { isRead: true }
    );

    // Return the updated unread count
    const unreadCount = await UserNotification.countDocuments({
      userId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      unreadCount,
    });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark all notifications as read",
    });
  }
};

// Delete user notification
const deleteUserNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user._id;

    const result = await UserNotification.deleteOne({
      _id: notificationId,
      userId,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Notification deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete notification",
    });
  }
};

// ============================================
// PROVIDER NOTIFICATIONS
// ============================================

// Get provider notifications
const getProviderNotifications = async (req, res) => {
  try {
    const providerId = req.user._id;
    const userRole = req.user.role;

    // Only allow providers to access provider notifications
    if (userRole !== "provider") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Provider role required.",
      });
    }

    const { page = 1, limit = 20, isRead } = req.query;

    const filter = { providerId };
    if (isRead !== undefined) {
      filter.isRead = isRead === "true";
    }

    const notifications = await ProviderNotification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate("relatedData.bookingId", "bookingDate status")
      .populate("relatedData.userId", "fullname email")
      .populate("relatedData.serviceId", "name pointsPrice")
      .populate("relatedData.reviewId", "rating comment");

    const totalNotifications =
      await ProviderNotification.countDocuments(filter);
    const unreadCount = await ProviderNotification.countDocuments({
      providerId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      data: {
        notifications,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalNotifications / limit),
          totalNotifications,
          unreadCount,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching provider notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
};

// Mark provider notification as read
const markProviderNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const providerId = req.user._id;

    const notification = await ProviderNotification.findOne({
      _id: notificationId,
      providerId,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    await notification.markAsRead();

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
    });
  }
};

// Mark all provider notifications as read
const markAllProviderNotificationsAsRead = async (req, res) => {
  try {
    const providerId = req.user._id;

    await ProviderNotification.updateMany(
      { providerId, isRead: false },
      { isRead: true }
    );

    const unreadCount = await ProviderNotification.countDocuments({
      providerId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      message: "All provider notifications marked as read",
      unreadCount,
    });
  } catch (error) {
    console.error("Error marking all provider notifications as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark all provider notifications as read",
    });
  }
};

// ============================================
// ADMIN NOTIFICATIONS
// ============================================

// Get admin notifications
const getAdminNotifications = async (req, res) => {
  try {
    const adminId = req.admin._id;
    const { page = 1, limit = 20 } = req.query;

    const filter = { adminId };

    const notifications = await AdminNotification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate("relatedData.userId", "fullname email role")
      .populate("relatedData.providerId", "fullname email")
      .populate("relatedData.bookingId", "bookingDate status");

    const totalNotifications = await AdminNotification.countDocuments(filter);

    // unread count for this admin (prefer targeted admin notifications)
    let unreadCount = await AdminNotification.countDocuments({
      adminId,
      isRead: false,
    });

    // If no targeted notifications found for this admin, attempt a
    // fallback to include any global/adminless notifications. This helps
    // surface notifications created without an adminId (legacy or bug).
    let fallbackNotifications = [];
    let fallbackTotal = 0;
    if (totalNotifications === 0) {
      try {
        console.info(
          `No admin-targeted notifications found for admin ${adminId}, trying fallback queries.`
        );
        const globalFilter = {
          $or: [{ adminId: null }, { adminId: { $exists: false } }],
        };
        fallbackNotifications = await AdminNotification.find(globalFilter)
          .sort({ createdAt: -1 })
          .limit(limit * 1)
          .skip((page - 1) * limit)
          .populate("relatedData.userId", "fullname email role")
          .populate("relatedData.providerId", "fullname email")
          .populate("relatedData.bookingId", "bookingDate status");

        fallbackTotal = await AdminNotification.countDocuments(globalFilter);
      } catch (e) {
        console.warn(
          "Fallback admin notification query failed:",
          e?.message || e
        );
      }
    }

    // If no targeted unread notifications but we returned fallback results,
    // compute unread count for fallback (global) notifications as well.
    if ((unreadCount || 0) === 0 && (fallbackTotal || 0) > 0) {
      try {
        const globalFilter = {
          $or: [{ adminId: null }, { adminId: { $exists: false } }],
          isRead: false,
        };
        const fallbackUnread =
          await AdminNotification.countDocuments(globalFilter);
        unreadCount = fallbackUnread;
      } catch (e) {
        // ignore fallback unread count errors
      }
    }

    res.status(200).json({
      success: true,
      data: {
        // Prefer targeted notifications, otherwise provide fallback results
        notifications: notifications.length
          ? notifications
          : fallbackNotifications,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil((totalNotifications || fallbackTotal) / limit),
          totalNotifications: totalNotifications || fallbackTotal,
          unreadCount,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching admin notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
};

// Mark all admin notifications as read
const markAllAdminNotificationsAsRead = async (req, res) => {
  try {
    const adminId = req.admin._id;

    await AdminNotification.updateMany(
      { adminId, isRead: false },
      { isRead: true }
    );

    const unreadCount = await AdminNotification.countDocuments({
      adminId,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      message: "All admin notifications marked as read",
      unreadCount,
    });
  } catch (error) {
    console.error("Error marking all admin notifications as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark all admin notifications as read",
    });
  }
};

// Mark single admin notification as read
const markAdminNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const adminId = req.admin._id;

    const notification = await AdminNotification.findOne({
      _id: notificationId,
      adminId,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    await notification.markAsRead();

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    console.error("Error marking admin notification as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
    });
  }
};

export {
  deleteUserNotification,
  // Admin notification endpoints
  getAdminNotifications,
  // Provider notification endpoints
  getProviderNotifications,
  // User notification endpoints
  getUserNotifications,
  markAllAdminNotificationsAsRead,
  // New mark-all endpoints
  markAllProviderNotificationsAsRead,
  markAllUserNotificationsAsRead,
  markProviderNotificationAsRead,
  markUserNotificationAsRead,
  // Admin single notification
  markAdminNotificationAsRead,
};
