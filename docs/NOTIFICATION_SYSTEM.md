# 🔔 Notification System Documentation

## Overview

The notification system provides real-time notifications for users, providers, and admins with automatic coupon expiry reminders integrated into the loyalty system.

## Architecture

### Database Models

- **UserNotification** - Notifications for regular users
- **ProviderNotification** - Notifications for service providers
- **AdminNotification** - Notifications for administrators

### Authentication

- **Users & Providers**: Uses `verifyJWT` middleware from `auth.middleware.js`
- **Admins**: Uses `verifyAdminJWT` middleware from `adminAuth.middleware.js`

## API Endpoints

### 🔵 User Notifications

#### Get User Notifications

```http
GET /api/v1/notifications/user
Authorization: Cookie (accessToken) or Bearer Token
Role: user only
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `isRead` (optional): Filter by read status (true/false)

**Response:**

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "notification_id",
        "type": "coupon_expiry_reminder",
        "title": "Coupon Expiring Soon!",
        "message": "Your 20% discount coupon expires on 10/10/2025",
        "isRead": false,
        "priority": "high",
        "relatedData": {
          "couponId": "coupon_id"
        },
        "actionButton": {
          "text": "View Coupon",
          "action": "view_coupon",
          "url": "/loyalty/coupons/coupon_id"
        },
        "createdAt": "2025-10-09T10:00:00Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 3,
      "totalNotifications": 45,
      "unreadCount": 12
    }
  }
}
```

#### Mark User Notification as Read

```http
PATCH /api/v1/notifications/user/:notificationId/read
Authorization: Cookie (accessToken) or Bearer Token
Role: user only
```

**Response:**

```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

#### Mark All User Notifications as Read

```http
PATCH /api/v1/notifications/user/read-all
Authorization: Cookie (accessToken) or Bearer Token
Role: user only
```

**Response:**

```json
{
  "success": true,
  "message": "All notifications marked as read"
}
```

#### Delete User Notification

```http
DELETE /api/v1/notifications/user/:notificationId
Authorization: Cookie (accessToken) or Bearer Token
Role: user only
```

**Response:**

```json
{
  "success": true,
  "message": "Notification deleted successfully"
}
```

### 🟢 Provider Notifications

#### Get Provider Notifications

```http
GET /api/v1/notifications/provider
Authorization: Cookie (accessToken) or Bearer Token
Role: provider only
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `isRead` (optional): Filter by read status (true/false)

**Response:**

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "notification_id",
        "type": "new_booking_request",
        "title": "🔔 New Booking Request",
        "message": "You have a new booking request from John Doe",
        "isRead": false,
        "priority": "high",
        "relatedData": {
          "bookingId": "booking_id",
          "userId": "user_id"
        },
        "actionButton": {
          "text": "View Booking",
          "action": "view_booking",
          "url": "/provider/bookings/booking_id"
        },
        "createdAt": "2025-10-09T10:00:00Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 2,
      "totalNotifications": 30,
      "unreadCount": 8
    }
  }
}
```

#### Mark Provider Notification as Read

```http
PATCH /api/v1/notifications/provider/:notificationId/read
Authorization: Cookie (accessToken) or Bearer Token
Role: provider only
```

**Response:**

```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

### 🔴 Admin Notifications

#### Get Admin Notifications

```http
GET /api/v1/notifications/admin
Authorization: Cookie (accessToken) or Bearer Token
Authentication: Admin JWT required
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `isRead` (optional): Filter by read status (true/false)
- `priority` (optional): Filter by priority (low/medium/high/urgent)

**Response:**

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "notification_id",
        "type": "new_user_registration",
        "title": "👤 New User Registration",
        "message": "New user John Doe has registered on the platform",
        "isRead": false,
        "priority": "low",
        "relatedData": {
          "userId": "user_id"
        },
        "actionButton": {
          "text": "View User",
          "action": "view_user",
          "url": "/admin/users/user_id"
        },
        "createdAt": "2025-10-09T10:00:00Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 5,
      "totalNotifications": 100,
      "unreadCount": 25
    },
    "priorityStats": [
      { "_id": "urgent", "count": 3 },
      { "_id": "high", "count": 8 },
      { "_id": "medium", "count": 10 },
      { "_id": "low", "count": 4 }
    ]
  }
}
```

#### Mark Admin Notification as Read

```http
PATCH /api/v1/notifications/admin/:notificationId/read
Authorization: Cookie (accessToken) or Bearer Token
Authentication: Admin JWT required
```

**Response:**

```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

## Notification Types

### User Notification Types

- `coupon_expiry_reminder` - 1 day before coupon expires
- `coupon_activated` - When user activates a coupon
- `coupon_earned` - When user earns a new coupon
- `booking_confirmed` - When booking is confirmed
- `booking_completed` - When booking is completed
- `review_request` - Request to leave a review
- `system_update` - System announcements
- `promotional` - Marketing messages

### Provider Notification Types

- `new_booking_request` - New booking from customer
- `booking_confirmed` - Customer confirmed booking
- `booking_cancelled` - Customer cancelled booking
- `booking_completed` - Booking marked as completed
- `payment_received` - Payment received notification
- `review_received` - New review from customer
- `profile_verification` - Profile verification status
- `system_update` - System announcements
- `promotional` - Marketing messages
- `performance_report` - Monthly/weekly reports

### Admin Notification Types

- `new_user_registration` - New user signed up
- `new_provider_application` - Provider wants to join
- `provider_verification_request` - Provider submitted documents
- `dispute_reported` - User/provider dispute
- `payment_issue` - Payment processing problems
- `system_error` - Technical errors
- `security_alert` - Security incidents
- `performance_alert` - System performance issues
- `content_moderation` - Content needs review
- `backup_status` - Backup job status
- `maintenance_required` - System maintenance needed

## Priority Levels

- `low` - Informational messages
- `medium` - Normal notifications (default)
- `high` - Important notifications requiring attention
- `urgent` - Critical notifications requiring immediate action

## Automatic Features

### 🤖 Coupon Expiry Reminders

- **Trigger**: Runs daily at 9 AM via cron job
- **Logic**: Finds activated coupons expiring in 24 hours
- **Action**: Creates `coupon_expiry_reminder` notification
- **Prevention**: Won't create duplicate reminders

### 🎉 Coupon Earned Notifications

- **Trigger**: When user completes booking cycle in loyalty system
- **Action**: Creates `coupon_earned` notification with activation button

### 🧹 Auto Cleanup

- **Trigger**: Runs weekly on Sunday at 2 AM
- **Action**: Deletes expired notifications (30+ days old)

## Workflow Integration

### Loyalty System Integration

```javascript
// When coupon is earned (in loyalty.controller.js)
if (updateResult.couponGenerated) {
  newCoupon = await LoyaltyCoupon.createLoyaltyCoupon(userId, isPremiumMember);

  // 🔔 Automatic notification creation
  await NotificationService.createCouponEarnedNotification(userId, newCoupon);
}
```

### Scheduled Jobs

```javascript
// Daily coupon expiry check at 9 AM
cron.schedule("0 9 * * *", async () => {
  await NotificationService.checkAndCreateCouponExpiryReminders();
});

// Weekly cleanup on Sunday at 2 AM
cron.schedule("0 2 * * 0", async () => {
  await NotificationService.cleanupExpiredNotifications();
});
```

## Error Responses

### 401 Unauthorized

```json
{
  "success": false,
  "message": "Unauthorized access"
}
```

### 403 Forbidden

```json
{
  "success": false,
  "message": "Access denied. User role required."
}
```

### 404 Not Found

```json
{
  "success": false,
  "message": "Notification not found"
}
```

### 500 Server Error

```json
{
  "success": false,
  "message": "Failed to fetch notifications"
}
```

## Usage Examples

### Frontend Integration for User Dashboard

```javascript
// Get user notifications
const getNotifications = async () => {
  const response = await fetch("/api/v1/notifications/user", {
    credentials: "include", // Include cookies
  });
  const data = await response.json();

  if (data.success) {
    setNotifications(data.data.notifications);
    setUnreadCount(data.data.pagination.unreadCount);
  }
};

// Mark notification as read
const markAsRead = async (notificationId) => {
  await fetch(`/api/v1/notifications/user/${notificationId}/read`, {
    method: "PATCH",
    credentials: "include",
  });
};

// Mark all as read
const markAllAsRead = async () => {
  await fetch("/api/v1/notifications/user/read-all", {
    method: "PATCH",
    credentials: "include",
  });
};
```

### Provider Dashboard Integration

```javascript
// Get provider notifications with unread filter
const getProviderNotifications = async () => {
  const response = await fetch("/api/v1/notifications/provider?isRead=false", {
    credentials: "include",
  });
  const data = await response.json();

  if (data.success) {
    setNotifications(data.data.notifications);
  }
};
```

### Admin Dashboard Integration

```javascript
// Get admin notifications with priority filter
const getUrgentNotifications = async () => {
  const response = await fetch("/api/v1/notifications/admin?priority=urgent", {
    credentials: "include",
  });
  const data = await response.json();

  if (data.success) {
    setUrgentNotifications(data.data.notifications);
    setPriorityStats(data.data.priorityStats);
  }
};
```

## Manual Testing

### Test User Notifications

```bash
# Get user notifications
curl -X GET "http://localhost:2500/api/v1/notifications/user" \
  -H "Cookie: accessToken=YOUR_USER_TOKEN"

# Mark notification as read
curl -X PATCH "http://localhost:2500/api/v1/notifications/user/NOTIFICATION_ID/read" \
  -H "Cookie: accessToken=YOUR_USER_TOKEN"
```

### Test Provider Notifications

```bash
# Get provider notifications
curl -X GET "http://localhost:2500/api/v1/notifications/provider" \
  -H "Cookie: accessToken=YOUR_PROVIDER_TOKEN"
```

### Test Admin Notifications

```bash
# Get admin notifications
curl -X GET "http://localhost:2500/api/v1/notifications/admin" \
  -H "Cookie: accessToken=YOUR_ADMIN_TOKEN"
```

## Summary

✅ **Simple Architecture**: 3 separate models for easy dashboard integration
✅ **Existing Auth**: Uses your current `verifyJWT` and `verifyAdminJWT` middlewares
✅ **Automatic Integration**: Loyalty system creates notifications automatically
✅ **Scheduled Jobs**: Daily expiry reminders and weekly cleanup
✅ **Production Ready**: Pagination, error handling, and role validation
✅ **Dashboard Ready**: Perfect for user, provider, and admin dashboards
