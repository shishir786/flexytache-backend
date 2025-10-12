# Notification System Overview

## System Architecture

### ✅ **Separate Notification Models**

#### 1. **User Notifications**

- **Model**: `UserNotification`
- **Collection**: `userNotifications`
- **Recipients**: Regular users who book services

#### 2. **Provider Notifications**

- **Model**: `ProviderNotification`
- **Collection**: `providerNotifications`
- **Recipients**: Service providers

#### 3. **Admin Notifications**

- **Model**: `AdminNotification`
- **Collection**: `adminNotifications`
- **Recipients**: Platform administrators

## ✅ **60-Day Auto-Cleanup System**

### Database TTL (Time To Live) Configuration

Both notification models have automatic cleanup after **60 days**:

```javascript
// Automatic expiry after 60 days
expiresAt: {
  type: Date,
  default: () => new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
}

// MongoDB TTL index for automatic deletion
.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

### How It Works:

1. When notification is created → `expiresAt` set to 60 days from now
2. MongoDB automatically removes documents when `expiresAt` is reached
3. No manual cleanup needed - happens in background
4. Queries only return notifications within 60-day window

## ✅ **Newest First Sorting**

### Controller Implementation

```javascript
// Both user and provider notifications sorted by newest first
.sort({ createdAt: -1 })  // Descending order (newest on top)
```

### Result:

- Most recent notifications appear first
- Older notifications appear later
- Natural chronological flow for users

## **Notification Types**

### User Notification Types:

- `coupon_expiry_reminder` - Coupon about to expire
- `coupon_activated` - Coupon successfully activated
- `coupon_earned` - New coupon earned from loyalty
- `booking_confirmed` - Booking confirmed by provider
- `booking_completed` - Service completed
- **`booking_revised_offer`** - ✨ Provider sent revised offer
- `review_request` - Request to leave review
- `system_update` - Platform updates
- `promotional` - Marketing notifications

### Provider Notification Types:

- `new_booking_request` - New booking request received
- `booking_confirmed` - Booking confirmed
- `booking_cancelled` - Booking cancelled by user
- `booking_completed` - Service marked complete
- **`booking_offer_accepted`** - ✨ User accepted revised offer
- **`booking_offer_rejected`** - ✨ User rejected revised offer
- `payment_received` - Payment processed
- `review_received` - New review from user
- `profile_verification` - Verification status update
- `system_update` - Platform updates
- `promotional` - Marketing notifications
- `performance_report` - Performance metrics

## **Revision System Integration**

### User Notification (Revised Offer Received)

```javascript
{
  userId: ObjectId,
  type: "booking_revised_offer",
  title: "📝 Revised Offer Received",
  message: "Provider Name has sent a revised offer for 'Service Title'...",
  relatedData: {
    bookingId: ObjectId,
    providerId: ObjectId,
    serviceId: ObjectId,
    newPrice: 150,
    newDate: Date // or null if time flexible
  },
  actionButton: {
    text: "View Offer",
    action: "view_revised_offer",
    url: "/bookings/revised-offers"
  }
}
```

### Provider Notification (Offer Response)

```javascript
{
  providerId: ObjectId,
  type: "booking_offer_accepted", // or "booking_offer_rejected"
  title: "✅ Revised Offer Accepted", // or "❌ Revised Offer Rejected"
  message: "User Name has accepted your revised offer...",
  relatedData: {
    bookingId: ObjectId,
    userId: ObjectId,
    serviceId: ObjectId,
    response: "accepted" // or "rejected"
  },
  actionButton: {
    text: "View Booking",
    action: "view_booking",
    url: "/provider/bookings/123"
  }
}
```

## **API Endpoints**

### User Notifications

- `GET /api/notifications/user` - Get user notifications (newest first)
- `PATCH /api/notifications/user/:id/read` - Mark notification as read
- `PATCH /api/notifications/user/read-all` - Mark all as read
- `DELETE /api/notifications/user/:id` - Delete notification

### Provider Notifications

- `GET /api/notifications/provider` - Get provider notifications (newest first)
- `PATCH /api/notifications/provider/:id/read` - Mark notification as read
- `PATCH /api/notifications/provider/read-all` - Mark all as read
- `DELETE /api/notifications/provider/:id` - Delete notification

### Query Parameters

- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20)
- `isRead` - Filter by read status (true/false)

## **Database Indexes**

### Performance Optimization

```javascript
// User Notifications
userNotificationSchema.index({ userId: 1, isRead: 1 }); // Filter queries
userNotificationSchema.index({ userId: 1, createdAt: -1 }); // Sorting queries
userNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL

// Provider Notifications
providerNotificationSchema.index({ providerId: 1, isRead: 1 });
providerNotificationSchema.index({ providerId: 1, createdAt: -1 });
providerNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

## **Response Format**

### Notification List Response

```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "notification_id",
        "type": "booking_revised_offer",
        "title": "📝 Revised Offer Received",
        "message": "Provider sent revised offer...",
        "isRead": false,
        "priority": "high",
        "createdAt": "2024-01-01T12:00:00Z",
        "relatedData": {
          "bookingId": "booking_id",
          "newPrice": 150
        },
        "actionButton": {
          "text": "View Offer",
          "url": "/bookings/revised-offers"
        }
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 3,
      "totalNotifications": 25,
      "unreadCount": 5
    }
  }
}
```

## **Security Features**

### Access Control

- Users can only access their own notifications (`userId` filter)
- Providers can only access their own notifications (`providerId` filter)
- Role-based access control (user/provider roles required)

### Data Validation

- Enum validation for notification types
- Required field validation
- Proper ObjectId validation for related data

## **Service Integration**

### NotificationService Methods

```javascript
// Create user notification
NotificationService.createUserNotification(userId, type, data);

// Create provider notification
NotificationService.createProviderNotification(providerId, type, data);

// Specialized methods
NotificationService.createCouponExpiryReminder(userId, coupon);
NotificationService.createCouponEarnedNotification(userId, coupon);
```

## **Monitoring & Maintenance**

### Automatic Cleanup

- MongoDB TTL handles automatic deletion after 60 days
- No manual intervention required
- Cleanup happens in background

### Performance Monitoring

- Proper indexing for fast queries
- Pagination to handle large datasets
- Efficient filtering and sorting

### Error Handling

- Graceful failure for notification creation
- Main operations continue even if notifications fail
- Comprehensive error logging

## **Usage in Revision System**

### When Provider Sends Revision:

1. Update booking with revised offer
2. Create user notification automatically
3. User sees notification in their feed (newest first)
4. Notification expires after 60 days

### When User Responds:

1. Update booking status
2. Create provider notification automatically
3. Provider sees response in their feed (newest first)
4. Notification expires after 60 days

This system ensures both parties stay informed throughout the revision process while maintaining clean, organized notification management with automatic cleanup. 🎯
