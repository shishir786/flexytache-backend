# 🔄 Notification System Workflow

## System Flow Diagram

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   USER APPS     │    │  PROVIDER APPS  │    │   ADMIN APPS    │
│                 │    │                 │    │                 │
│ • Dashboard     │    │ • Dashboard     │    │ • Dashboard     │
│ • Mobile App    │    │ • Mobile App    │    │ • Web Panel     │
│ • Web App       │    │ • Web App       │    │                 │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          │ GET /notifications/  │                      │
          │ user                 │                      │
          │                      │ GET /notifications/  │
          ▼                      │ provider             │
┌─────────────────┐              │                      │
│   AUTH CHECK    │              ▼                      │ GET /notifications/
│                 │    ┌─────────────────┐              │ admin
│ verifyJWT       │    │   AUTH CHECK    │              │
│ (role: user)    │    │                 │              ▼
└─────────┬───────┘    │ verifyJWT       │    ┌─────────────────┐
          │            │ (role: provider)│    │   AUTH CHECK    │
          │            └─────────┬───────┘    │                 │
          │                      │            │ verifyAdminJWT  │
          ▼                      ▼            │ (admin role)    │
┌─────────────────────────────────────────────┴───────┬─────────┘
│              NOTIFICATION CONTROLLER                │
│                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ │
│ │getUserNotifs()  │ │getProviderNotifs│ │getAdminNotifs() │ │
│ │                 │ │                 │ │                 │ │
│ │• Check role     │ │• Check role     │ │• Get priority   │ │
│ │• Get user notifs│ │• Get provider   │ │• Get admin      │ │
│ │• Return with    │ │  notifications  │ │  notifications  │ │
│ │  unread count   │ │• Return with    │ │• Return with    │ │
│ │                 │ │  unread count   │ │  priority stats │ │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘ │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                    DATABASE LAYER                          │
│                                                             │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ │
│ │UserNotification │ │ProviderNotific. │ │AdminNotific.    │ │
│ │                 │ │                 │ │                 │ │
│ │• userId         │ │• providerId     │ │• adminId        │ │
│ │• type           │ │• type           │ │• type           │ │
│ │• title          │ │• title          │ │• title          │ │
│ │• message        │ │• message        │ │• message        │ │
│ │• isRead         │ │• isRead         │ │• isRead         │ │
│ │• priority       │ │• priority       │ │• priority       │ │
│ │• relatedData    │ │• relatedData    │ │• relatedData    │ │
│ │• actionButton   │ │• actionButton   │ │• actionButton   │ │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## Automatic Notification Creation

### 🎯 Loyalty System Integration

```
USER COMPLETES BOOKING
         │
         ▼
┌─────────────────┐
│ LOYALTY SYSTEM  │
│                 │
│ 1. Update       │
│    progress     │
│ 2. Check if     │
│    coupon earned│
│ 3. Create coupon│
│         │       │
│         ▼       │
│ ┌─────────────┐ │
│ │CREATE NOTIF │ │
│ │             │ │
│ │ NotificationService.createCouponEarnedNotification()
│ │             │ │
│ │ ▼           │ │
│ │ UserNotific │ │
│ │ {           │ │
│ │  type: "coupon_earned",
│ │  title: "🎉 New Coupon!",
│ │  actionButton: "Activate"
│ │ }           │ │
│ └─────────────┘ │
└─────────────────┘
```

### ⏰ Scheduled Reminder System

```
DAILY CRON JOB (9 AM)
         │
         ▼
┌─────────────────────────────────────┐
│ NotificationService.               │
│ checkAndCreateCouponExpiryReminders │
│                                     │
│ 1. Find coupons expiring in 24hrs  │
│ 2. Check if reminder already sent  │
│ 3. Create expiry reminder          │
│         │                           │
│         ▼                           │
│ ┌─────────────────────────────────┐ │
│ │ UserNotification.create({       │ │
│ │   type: "coupon_expiry_reminder",│ │
│ │   title: "Coupon Expiring Soon!",│ │
│ │   priority: "high",             │ │
│ │   actionButton: "View Coupon"   │ │
│ │ })                              │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## API Request Flow

### User Dashboard Request

```
1. Frontend sends GET /api/v1/notifications/user
   ↓
2. verifyJWT middleware checks auth token
   ↓
3. getUserNotifications() controller
   ├── Check user role (must be "user")
   ├── Query UserNotification collection
   ├── Apply pagination
   ├── Count unread notifications
   └── Return formatted response
   ↓
4. Frontend receives notifications array + unread count
```

### Provider Dashboard Request

```
1. Frontend sends GET /api/v1/notifications/provider
   ↓
2. verifyJWT middleware checks auth token
   ↓
3. getProviderNotifications() controller
   ├── Check user role (must be "provider")
   ├── Query ProviderNotification collection
   ├── Populate related booking/user data
   ├── Apply pagination
   └── Return formatted response
   ↓
4. Frontend receives provider notifications
```

### Admin Dashboard Request

```
1. Frontend sends GET /api/v1/notifications/admin
   ↓
2. verifyAdminJWT middleware checks admin auth
   ↓
3. getAdminNotifications() controller
   ├── Query AdminNotification collection
   ├── Apply priority/read filters
   ├── Generate priority statistics
   ├── Apply pagination
   └── Return formatted response with stats
   ↓
4. Admin panel receives notifications + priority breakdown
```

## Notification Creation Triggers

### User Notifications

- ✅ **Coupon Earned**: Loyalty system creates when booking cycle completes
- ✅ **Coupon Expiring**: Daily cron job creates 24hrs before expiry
- 🔄 **Booking Confirmed**: When provider accepts booking
- 🔄 **Review Request**: After booking completion

### Provider Notifications

- 🔄 **New Booking**: When user creates booking request
- 🔄 **Review Received**: When user leaves review
- 🔄 **Payment Received**: When payment processes

### Admin Notifications

- 🔄 **New User**: When user registers
- 🔄 **Provider Verification**: When provider submits documents
- 🔄 **System Errors**: Automatic error reporting

## Security & Validation

### Authentication Flow

```
Request → Middleware → Controller → Database
   │         │           │
   │         │           └── Role validation
   │         └── Token validation
   └── Authorization header/cookie
```

### Role-Based Access

- **Users**: Can only access `/notifications/user` endpoints
- **Providers**: Can only access `/notifications/provider` endpoints
- **Admins**: Can only access `/notifications/admin` endpoints

### Data Isolation

- Each notification type stored in separate collections
- User notifications filtered by `userId`
- Provider notifications filtered by `providerId`
- Admin notifications filtered by `adminId`

## Performance Optimizations

### Database Indexes

```javascript
// UserNotification indexes
{ userId: 1, isRead: 1 }     // Fast filtering by user and read status
{ userId: 1, createdAt: -1 } // Fast sorting by date for user
{ expiresAt: 1 }             // Auto-deletion TTL index

// Similar indexes for Provider and Admin collections
```

### Pagination

- Default: 20 notifications per page
- Prevents large data transfers
- Includes total count and unread count

### Auto Cleanup

- TTL indexes automatically delete expired notifications
- Weekly cron job for manual cleanup
- Prevents database bloat

## Monitoring & Maintenance

### Scheduled Jobs Status

```
✅ Daily coupon expiry check: 9 AM
✅ Weekly notification cleanup: Sunday 2 AM
✅ Subscription scheduler integration
```

### Error Handling

- Graceful error responses with proper HTTP status codes
- Console logging for debugging
- Failed notification creation doesn't break main operations

## Integration Points

### Current Integrations

✅ **Loyalty System**: Automatic coupon notifications
✅ **Authentication**: Uses existing auth middlewares
✅ **Database**: MongoDB with proper indexing

### Future Integration Opportunities

🔄 **Booking System**: Booking status notifications
🔄 **Review System**: New review notifications
🔄 **Payment System**: Payment status notifications
🔄 **Email Service**: Email notification delivery
🔄 **Push Notifications**: Mobile app notifications

This notification system is designed to be simple, reliable, and easily extensible for future requirements! 🚀
