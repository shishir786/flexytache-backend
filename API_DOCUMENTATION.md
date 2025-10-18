# API Documentation

---

## User Bookings Module

### API 1: Get All User Bookings

**GET** `/api/v1/bookings/`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "serviceId": "...", "status": "pending" }],
  "message": "Bookings fetched successfully.",
  "success": true
}
```

### API 2: Create Booking for Service

**POST** `/api/v1/bookings/service/:serviceId`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Request Body:**

```json
{
  "bookingDate": "2025-10-14T10:00:00Z",
  "address": "123 Main St",
  "apartmentNumber": "A-1",
  "details": "Please call on arrival.",
  "couponId": "optional_coupon_id"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "serviceId": "...", "status": "pending" },
  "message": "Booking created successfully.",
  "success": true
}
```

### API 3: Get Booking by ID

**GET** `/api/v1/bookings/:bookingId`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "serviceId": "...", "status": "pending" },
  "message": "Booking fetched successfully.",
  "success": true
}
```

### API 4: Cancel Booking

**PATCH** `/api/v1/bookings/:bookingId`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Request Body:**

```json
{
  "reason": "Change of plans"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking cancelled successfully.",
  "success": true
}
```

### API 5: Get Cancellation Reasons

**GET** `/api/v1/bookings/cancellation-reasons`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": ["Change of plans", "Found another provider"],
  "message": "Cancellation reasons fetched successfully.",
  "success": true
}
```

### API 6: Sync Loyalty Progress

**POST** `/api/v1/bookings/sync-loyalty`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Loyalty progress synced successfully.",
  "success": true
}
```

### API 7: Debug Booking Status

**GET** `/api/v1/bookings/debug-status`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "status": "pending" },
  "message": "Booking status debug info.",
  "success": true
}
```

### API 8: Update Booking Status (Provider Only)

**PATCH** `/api/v1/bookings/:bookingId/status`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Request Body:**

```json
{
  "status": "accepted"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking status updated successfully.",
  "success": true
}
```

### API 9: Add Booking Rating

**POST** `/api/v1/bookings/:bookingId/rating`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Request Body:**

```json
{
  "rating": 5,
  "review": "Great service!"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "message": "Rating added successfully.",
  "success": true
}
```

### API 10: Mark Booking Completed

**PATCH** `/api/v1/bookings/:bookingId/complete`

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking marked as completed.",
  "success": true
}
```

---

### API 2: Subscribe to Premium

POST /api/v1/subscriptions/subscribe
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "paymentMethod": "stripe",
  "paymentReference": "stripe_payment_id"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "userType": "user", "status": "active" },
  "message": "Subscribed to premium successfully.",
  "success": true
}
```

### API 3: Get My Subscription

GET /api/v1/subscriptions/my-subscription
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "userType": "user", "status": "active" },
  "message": "Subscription fetched successfully.",
  "success": true
}
```

### API 4: Get Subscription History

GET /api/v1/subscriptions/history
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "status": "expired" }],
  "message": "Subscription history fetched successfully.",
  "success": true
}
```

### API 5: Cancel Subscription

PATCH /api/v1/subscriptions/cancel
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Subscription cancelled successfully.",
  "success": true
}
```

### API 6: Check Premium Status

GET /api/v1/subscriptions/status
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "isPremium": true },
  "message": "Premium status checked successfully.",
  "success": true
}
```

### API 7: Renew Subscription

PATCH /api/v1/subscriptions/renew
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Subscription renewed successfully.",
  "success": true
}
```

### API 8: Get Subscription Stats

GET /api/v1/subscriptions/stats
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "active": 5, "expired": 2 },
  "message": "Subscription stats fetched successfully.",
  "success": true
}
```

---

## Subscriptions Admin Module

### API 1: Get All Subscription Configs

GET /api/v1/subscriptions/admin/configs
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "userType": "user", "monthlyPrice": 10 }],
  "message": "Subscription configurations retrieved successfully",
  "success": true
}
```

### API 2: Initialize Default Configs

POST /api/v1/subscriptions/admin/configs/initialize
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 201,
  "message": "Default subscription configs initialized.",
  "success": true
}
```

### API 3: Get/Update Pricing

GET /api/v1/subscriptions/admin/pricing
PATCH /api/v1/subscriptions/admin/pricing
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body (PATCH):**

```json
{
  "userType": "user",
  "monthlyPrice": 12,
  "currency": "USD"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "userType": "user", "monthlyPrice": 12 },
  "message": "Subscription pricing updated successfully.",
  "success": true
}
```

### API 4: Get All Subscriptions

GET /api/v1/subscriptions/admin/all
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "userType": "user", "status": "active" }],
  "message": "All subscriptions fetched successfully.",
  "success": true
}
```

### API 5: Get Subscription Statistics

GET /api/v1/subscriptions/admin/statistics
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "active": 10, "expired": 3 },
  "message": "Subscription statistics fetched successfully.",
  "success": true
}
```

### API 6: Get Revenue Analytics

GET /api/v1/subscriptions/admin/analytics/revenue
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "totalRevenue": 1000 },
  "message": "Revenue analytics fetched successfully.",
  "success": true
}
```

---

## Provider Projects Module

### API 1: Get All Projects for Provider

GET /api/v1/provider-projects/provider/:providerId
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "projectName": "..." }],
  "message": "Projects fetched successfully.",
  "success": true
}
```

### API 2: Get Single Project by ID

GET /api/v1/provider-projects/:id
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "projectName": "..." },
  "message": "Project fetched successfully.",
  "success": true
}
```

### API 3: Get My Projects (Provider)

GET /api/v1/provider-projects/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "projectName": "..." }],
  "message": "My projects fetched successfully.",
  "success": true
}
```

### API 4: Create Project (Provider)

POST /api/v1/provider-projects/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- projectName: string (required)
- projectAddress: string (required)
- projectPrice: number (required)
- serviceType: string (required)
- projectDetails: string (required)
- projectPhoto: file (required)
  **Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "projectName": "..." },
  "message": "Project created successfully.",
  "success": true
}
```

### API 5: Update Project (Provider)

PATCH /api/v1/provider-projects/my/:id
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- projectName, projectAddress, projectPrice, serviceType, projectDetails, projectPhoto (any can be updated)
  **Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "projectName": "..." },
  "message": "Project updated successfully.",
  "success": true
}
```

### API 6: Delete Project (Provider)

DELETE /api/v1/provider-projects/my/:id
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Project deleted successfully.",
  "success": true
}
```

### API 7: Get All Projects (Admin)

GET /api/v1/provider-projects/admin/all
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "projectName": "..." }],
  "message": "All projects fetched successfully.",
  "success": true
}
```

---

## Provider Bookings Module

### API 1: Get All Bookings for Provider

GET /api/v1/provider-bookings/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "status": "pending" }],
  "message": "Provider bookings fetched successfully.",
  "success": true
}
```

### API 2: Get Booking Stats

GET /api/v1/provider-bookings/stats
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "totalBookings": 10, "completed": 8 },
  "message": "Booking stats fetched successfully.",
  "success": true
}
```

### API 3: Get Provider Earnings

GET /api/v1/provider-bookings/earnings
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "totalEarnings": 1000 },
  "message": "Earnings fetched successfully.",
  "success": true
}
```

### API 4: Get Booking Details

GET /api/v1/provider-bookings/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "status": "pending" },
  "message": "Booking details fetched successfully.",
  "success": true
}
```

### API 5: Accept/Reject/Cancel Booking

PATCH /api/v1/provider-bookings/:bookingId/accept
PATCH /api/v1/provider-bookings/:bookingId/reject
PATCH /api/v1/provider-bookings/:bookingId/cancel
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking updated successfully.",
  "success": true
}
```

### API 6: Start/Complete Service

PATCH /api/v1/provider-bookings/:bookingId/start
PATCH /api/v1/provider-bookings/:bookingId/complete
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (for complete):**
multipart/form-data with serviceImages[]
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Service updated successfully.",
  "success": true
}
```

### API 7: Generate/Resend OTP

POST /api/v1/provider-bookings/:bookingId/generate-otp
POST /api/v1/provider-bookings/:bookingId/resend-otp
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "OTP sent successfully.",
  "success": true
}
```

### API 8: Mark Provider Completed

PATCH /api/v1/provider-bookings/:bookingId/mark-complete
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking marked as complete.",
  "success": true
}
```

### API 9: Revised Offer Operations

POST /api/v1/provider-bookings/:bookingId/send-revised-offer
GET /api/v1/provider-bookings/:bookingId/revised-offer
PATCH /api/v1/provider-bookings/:bookingId/respond-revised-offer
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Revised offer processed successfully.",
  "success": true
}
```

---

## Provider Services Module

### API 1: Get All Services

GET /api/v1/services/
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "title": "..." }],
  "message": "Services fetched successfully.",
  "success": true
}
```

### API 2: Create Service (Provider)

POST /api/v1/services/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- title: string (required)
- pointsPrice: number (required)
- category: string (required)
- details: string (required)
- servicePhoto: file (required)
  **Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "title": "..." },
  "message": "Service created successfully.",
  "success": true
}
```

### API 3: Update Service (Provider)

PATCH /api/v1/services/:serviceId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- title, pointsPrice, category, details, servicePhoto (any can be updated)
  **Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "title": "..." },
  "message": "Service updated successfully.",
  "success": true
}
```

### API 4: Delete Service (Provider)

DELETE /api/v1/services/:serviceId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Service deleted successfully.",
  "success": true
}
```

### API 5: Get Service by ID

GET /api/v1/services/:serviceId
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "title": "..." },
  "message": "Service fetched successfully.",
  "success": true
}
```

### API 6: Get Popular/Search/Location/Category/User Services

GET /api/v1/services/popular
GET /api/v1/services/search
GET /api/v1/services/location
GET /api/v1/services/category/:category
GET /api/v1/services/user
**Headers (for /user):**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "title": "..." }],
  "message": "Services fetched successfully.",
  "success": true
}
```

### API 7: Update Service Status (Provider)

PATCH /api/v1/services/:serviceId/status
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "status": "active"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Service status updated successfully.",
  "success": true
}
```

### API 8: Get Service Bookings (Provider)

GET /api/v1/services/:serviceId/bookings
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "status": "booked" }],
  "message": "Service bookings fetched successfully.",
  "success": true
}
```

---

## Notes Module

### API 1: Get Notes for Service

GET /api/v1/notes/service/:serviceId
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "content": "Note content" }],
  "message": "Notes fetched successfully.",
  "success": true
}
```

### API 2: Create Note for Booking

POST /api/v1/notes/booking/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- note: string (required)
- details: string (optional)
- image: file (optional)
  **Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "note": "..." },
  "message": "Note created successfully.",
  "success": true
}
```

### API 3: Get Note for Booking

GET /api/v1/notes/booking/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "note": "..." },
  "message": "Note fetched successfully.",
  "success": true
}
```

---

## Notifications Module

### API 1: Get User Notifications

GET /api/v1/notifications/user
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "message": "..." }],
  "message": "User notifications fetched successfully.",
  "success": true
}
```

### API 2: Mark User Notification as Read

PATCH /api/v1/notifications/user/:notificationId/read
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Notification marked as read.",
  "success": true
}
```

### API 3: Mark All User Notifications as Read

PATCH /api/v1/notifications/user/read-all
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "All notifications marked as read.",
  "success": true
}
```

### API 4: Delete User Notification

DELETE /api/v1/notifications/user/:notificationId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Notification deleted successfully.",
  "success": true
}
```

### API 5: Get Provider Notifications

GET /api/v1/notifications/provider
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "message": "..." }],
  "message": "Provider notifications fetched successfully.",
  "success": true
}
```

### API 6: Mark Provider Notification as Read

PATCH /api/v1/notifications/provider/:notificationId/read
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Notification marked as read.",
  "success": true
}
```

### API 7: Get Admin Notifications

GET /api/v1/notifications/admin
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "message": "..." }],
  "message": "Admin notifications fetched successfully.",
  "success": true
}
```

---

## Payouts Module

### API 1: Add Payment Account (Provider)

POST /api/v1/payouts/payment-account
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "accountType": "bank_transfer",
  "accountDetails": { "iban": "...", "bankName": "..." }
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "accountType": "bank_transfer" },
  "message": "Payment account added successfully.",
  "success": true
}
```

### API 2: Get Payment Accounts (Provider)

GET /api/v1/payouts/payment-accounts
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "accountType": "bank_transfer" }],
  "message": "Payment accounts fetched successfully.",
  "success": true
}
```

### API 3: Request Withdrawal (Provider)

POST /api/v1/payouts/request
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "requestedPoints": 100,
  "paymentMethod": "bank_transfer",
  "paymentAccountId": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "payoutId": "...", "amount": 100, "status": "pending" },
  "message": "Withdrawal request submitted.",
  "success": true
}
```

### API 4: Get My Payout History (Provider)

GET /api/v1/payouts/history
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "amount": 100, "status": "completed" }],
  "message": "Payout history fetched successfully.",
  "success": true
}
```

### API 5: Get Available Payment Methods

GET /api/v1/payouts/payment-methods
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": ["bank_transfer", "stripe", "paypal"],
  "message": "Payment methods fetched successfully.",
  "success": true
}
```

### API 6: Admin - Get All Payout Requests

GET /api/v1/payouts/admin/all
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "user": { "_id": "..." },
      "amount": 100,
      "status": "pending"
    }
  ],
  "message": "All payout requests fetched successfully.",
  "success": true
}
```

### API 7: Admin - Approve/Reject/Cancel Withdrawal

PATCH /api/v1/payouts/admin/approve/:payoutId
PATCH /api/v1/payouts/admin/reject/:payoutId
PATCH /api/v1/payouts/admin/cancel/:payoutId
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Payout updated successfully.",
  "success": true
}
```

---

## Reports Module

### API 1: Create Report

POST /api/v1/reports/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body (multipart/form-data):**

- providerId: string (required)
- reason: string (required)
- attachment: file (optional)
  **Response (Success):**

```json
{
  "statusCode": 201,
  "data": { "_id": "...", "reason": "..." },
  "message": "Report submitted successfully.",
  "success": true
}
```

### API 2: Get All Reports (Admin)

GET /api/v1/reports/admin
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "reason": "..." }],
  "message": "Reports fetched successfully.",
  "success": true
}
```

### API 3: Get Report by ID (Admin)

GET /api/v1/reports/admin/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "reason": "..." },
  "message": "Report fetched successfully.",
  "success": true
}
```

### API 4: Resolve Report (Admin)

PUT /api/v1/reports/admin/:id/resolve
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "resolution": "Resolved details"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Report resolved successfully.",
  "success": true
}
```

---

## Points Admin Module

### API 1: Get Points Config (Admin)

GET /api/v1/points/admin/config
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "costPerPoint": 0.1,
    "currency": "EUR",
    "packages": [
      {
        "id": 1,
        "points": 5,
        "cost": 5,
        "bonusLogic": "No bonus",
        "bonusPoints": 0,
        "popular": false
      },
      {
        "id": 2,
        "points": 100,
        "cost": 95,
        "bonusLogic": "+5% extra",
        "bonusPoints": 5,
        "popular": false
      },
      {
        "id": 3,
        "points": 500,
        "cost": 450,
        "bonusLogic": "+10% extra",
        "bonusPoints": 50,
        "popular": true
      }
    ],
    "allowManualAdjustments": true,
    "adjustmentReasons": [
      "Referral",
      "Bonus",
      "Refund",
      "Promotion",
      "Customer Service"
    ]
  },
  "message": "Points config fetched successfully.",
  "success": true
}
```

### API 2: Update Points Config (Admin)

PUT /api/v1/points/admin/config
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "costPerPoint": 0.12,
  "currency": "USD",
  "packages": [
    {
      "id": 1,
      "points": 10,
      "cost": 9,
      "bonusLogic": "No bonus",
      "bonusPoints": 0,
      "popular": false
    }
  ],
  "allowManualAdjustments": true,
  "adjustmentReasons": ["Referral", "Bonus"]
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Points config updated successfully.",
  "success": true
}
```

### API 3: Manual Point Adjustment (Admin)

POST /api/v1/points/admin/adjust
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "userId": "...",
  "amount": 100,
  "reason": "Bonus"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Points adjusted successfully.",
  "success": true
}
```

### API 4: Get Points Stats (Admin)

GET /api/v1/points/admin/stats
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "totalPoints": 100000,
    "totalUsers": 500,
    "totalProviders": 100
  },
  "message": "Points stats fetched successfully.",
  "success": true
}
```

### API 5: Get Commission Stats (Admin)

GET /api/v1/points/admin/commission-stats
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "totalCommission": 5000,
    "commissionRate": 0.1
  },
  "message": "Commission stats fetched successfully.",
  "success": true
}
```

---

## Loyalty Module

### API 1: Get Loyalty Program Info

GET /api/v1/loyalty/program-info
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "program": "...",
    "details": "..."
  },
  "message": "Loyalty program info fetched successfully.",
  "success": true
}
```

### API 2: Get Loyalty Progress

GET /api/v1/loyalty/progress
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "progress": {
      "totalBookingsCompleted": 5,
      "bookingsTowardNextCoupon": 2,
      "requiredBookings": 3,
      "progressPercentage": 66,
      "isPremiumMember": false,
      "discountPercentage": 10,
      "couponExpiryDays": 30
    },
    "activeCoupons": [
      {
        "id": "...",
        "code": "LOYAL10",
        "title": "10% Off",
        "description": "10% discount coupon",
        "discountType": "percent",
        "discountValue": 10,
        "expiresAt": "2025-12-01T00:00:00.000Z",
        "isActivated": false,
        "canBeActivated": true,
        "daysRemaining": 15
      }
    ],
    "statistics": {
      "totalPointsEarned": 500
    }
  },
  "message": "Loyalty progress fetched successfully.",
  "success": true
}
```

### API 3: Update Booking Completion (Loyalty)

POST /api/v1/loyalty/booking-completion
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "bookingId": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Booking completion updated for loyalty.",
  "success": true
}
```

### API 4: Get Coupon History

GET /api/v1/loyalty/coupons/history
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "id": "...", "code": "LOYAL10", "used": false }],
  "message": "Coupon history fetched successfully.",
  "success": true
}
```

### API 5: Activate Coupon for Next Booking

POST /api/v1/loyalty/coupons/activate
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "couponId": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Coupon activated for next booking.",
  "success": true
}
```

### API 6: Validate Coupon

POST /api/v1/loyalty/coupons/validate
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "couponCode": "LOYAL10"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "valid": true, "discount": 10 },
  "message": "Coupon validated successfully.",
  "success": true
}
```

### API 7: Redeem Coupon

POST /api/v1/loyalty/coupons/redeem
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "couponId": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Coupon redeemed successfully.",
  "success": true
}
```

---

## Users Module

### API 1: Get Provider Profile

GET /api/v1/users/provider/:providerId
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "fullname": "Provider Name",
    "bio": "...",
    "services": [{ "_id": "...", "name": "Service 1" }]
  },
  "message": "Provider profile fetched successfully.",
  "success": true
}
```

### API 2: Get All Providers

GET /api/v1/users/providers
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "fullname": "Provider Name", "bio": "..." }],
  "message": "Providers fetched successfully.",
  "success": true
}
```

### API 3: Get/Update/Delete Current User

GET /api/v1/users/current-user
PATCH /api/v1/users/update-user
PATCH /api/v1/users/update-avatar
DELETE /api/v1/users/delete-user
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Get Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "user@example.com",
    "fullname": "John Doe"
  },
  "message": "User profile fetched successfully.",
  "success": true
}
```

**Response (Update Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "user@example.com",
    "fullname": "John Doe Updated"
  },
  "message": "User profile updated successfully.",
  "success": true
}
```

**Response (Delete Success):**

```json
{
  "statusCode": 200,
  "message": "User deleted successfully.",
  "success": true
}
```

### API 4: Provider Feature Videos

GET /api/v1/users/feature-videos
POST /api/v1/users/feature-videos
DELETE /api/v1/users/feature-videos/:videoId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Get Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "url": "https://.../video.mp4",
      "uploadedAt": "2025-10-14T12:00:00.000Z"
    }
  ],
  "message": "Feature videos fetched successfully.",
  "success": true
}
```

**Response (Upload Success):**

```json
{
  "statusCode": 201,
  "data": {
    "_id": "...",
    "url": "https://.../video.mp4"
  },
  "message": "Feature video uploaded successfully.",
  "success": true
}
```

**Response (Delete Success):**

```json
{
  "statusCode": 200,
  "message": "Feature video deleted successfully.",
  "success": true
}
```

## Admin Module

### API 1: Admin Login

POST /api/v1/admin/login
**Request Body:**

```json
{
  "email": "admin@example.com",
  "password": "adminPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "token": "<ADMIN_JWT_TOKEN>",
    "admin": {
      "_id": "...",
      "email": "admin@example.com",
      "role": "admin"
    }
  },
  "message": "Admin login successful.",
  "success": true
}
```

**Response (Invalid Credentials):**

```json
{
  "statusCode": 401,
  "message": "Invalid email or password.",
  "success": false
}
```

### API 2: Forgot Admin Password

POST /api/v1/admin/forgot-password
**Request Body:**

```json
{
  "email": "admin@example.com"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Password reset OTP sent to your email.",
  "success": true
}
```

### API 3: Verify Admin Reset OTP

POST /api/v1/admin/verify-reset-otp
**Request Body:**

```json
{
  "email": "admin@example.com",
  "otp": "123456"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "OTP verified successfully.",
  "success": true
}
```

**Response (Invalid OTP):**

```json
{
  "statusCode": 400,
  "message": "Invalid or expired OTP.",
  "success": false
}
```

### API 4: Reset Admin Password

POST /api/v1/admin/reset-password
**Request Body:**

```json
{
  "email": "admin@example.com",
  "otp": "123456",
  "newPassword": "newAdminPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Password reset successfully.",
  "success": true
}
```

### API 5: Admin Logout

POST /api/v1/admin/logout
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Admin logged out successfully.",
  "success": true
}
```

### API 6: Get Current Admin

GET /api/v1/admin/me
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "admin@example.com",
    "role": "admin"
  },
  "message": "Admin profile fetched successfully.",
  "success": true
}
```

### API 7: Update Admin Profile

PATCH /api/v1/admin/me
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "name": "Admin Name",
  "profileImage": "<file>"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Admin profile updated successfully.",
  "success": true
}
```

### API 8: Change Admin Password

POST /api/v1/admin/me/change-password
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "oldPassword": "oldAdminPassword123",
  "newPassword": "newAdminPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Password changed successfully.",
  "success": true
}
```

### API 9: Create Admin

POST /api/v1/admin/create
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

**Request Body (multipart/form-data):**

- fullname: string (required)
- email: string (required)
- password: string (required)
- adminLevel: string (required, one of "super_admin", "admin", "moderator")
- profileImage: file (optional)

**Example (JSON for reference):**

```json
{
  "fullname": "New Admin",
  "email": "newadmin@example.com",
  "password": "adminPassword123",
  "adminLevel": "admin"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "data": {
    "admin": {
      "_id": "...",
      "fullname": "New Admin",
      "email": "newadmin@example.com",
      "adminLevel": "admin",
      "profileImage": "https://.../profile.jpg"
    }
  },
  "message": "admin created successfully",
  "success": true
}
```

### API 10: Get All Admins

GET /api/v1/admin/all
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "email": "admin@example.com",
      "role": "admin"
    }
  ],
  "message": "Admins fetched successfully.",
  "success": true
}
```

---

## Blogs Module

### API 1: Get All Blogs

GET /api/v1/blogs/
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "title": "Blog Title",
      "slug": "blog-title",
      "content": "..."
    }
  ],
  "message": "Blogs fetched successfully.",
  "success": true
}
```

### API 2: Get Blog by ID or Slug

GET /api/v1/blogs/:identifier
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "title": "Blog Title",
    "slug": "blog-title",
    "content": "..."
  },
  "message": "Blog fetched successfully.",
  "success": true
}
```

### API 3: Create Blog (Admin)

POST /api/v1/blogs/
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "title": "Blog Title",
  "content": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "message": "Blog created successfully.",
  "success": true
}
```

### API 4: Update Blog (Admin)

PATCH /api/v1/blogs/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "title": "Updated Blog Title",
  "content": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Blog updated successfully.",
  "success": true
}
```

### API 5: Delete Blog (Admin)

DELETE /api/v1/blogs/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Blog deleted successfully.",
  "success": true
}
```

---

## LegalDocs Module

### API 1: Get All Legal Documents (Admin)

GET /api/v1/legal-docs/admin
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    { "type": "privacy-policy", "content": "..." },
    { "type": "terms-conditions", "content": "..." }
  ],
  "message": "Legal documents fetched successfully.",
  "success": true
}
```

### API 2: Get Legal Document by Type (Admin)

GET /api/v1/legal-docs/admin/:type
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "type": "privacy-policy", "content": "..." },
  "message": "Legal document fetched successfully.",
  "success": true
}
```

### API 3: Update Legal Document (Admin)

PATCH /api/v1/legal-docs/admin/:type
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "content": "Updated content..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Legal document updated successfully.",
  "success": true
}
```

### API 4: Get Privacy Policy

GET /api/v1/legal-docs/privacy-policy
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "type": "privacy-policy", "content": "..." },
  "message": "Privacy policy fetched successfully.",
  "success": true
}
```

### API 5: Get Terms and Conditions

GET /api/v1/legal-docs/terms-conditions
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "type": "terms-conditions", "content": "..." },
  "message": "Terms and conditions fetched successfully.",
  "success": true
}
```

### API 6: Get All Legal Documents (Public)

GET /api/v1/legal-docs/
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    { "type": "privacy-policy", "content": "..." },
    { "type": "terms-conditions", "content": "..." }
  ],
  "message": "Legal documents fetched successfully.",
  "success": true
}
```

### API 7: Get Legal Document by Type (Public)

GET /api/v1/legal-docs/:type
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "type": "privacy-policy", "content": "..." },
  "message": "Legal document fetched successfully.",
  "success": true
}
```

---

## Notes Module

### API 1: Get Notes for Service

GET /api/v1/notes/service/:serviceId
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "content": "Note content", "serviceId": "..." }],
  "message": "Notes fetched successfully.",
  "success": true
}
```

### API 2: Create Note for Booking

POST /api/v1/notes/booking/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "content": "Note content",
  "image": "<file>"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "message": "Note created successfully.",
  "success": true
}
```

### API 3: Get Note for Booking

GET /api/v1/notes/booking/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "content": "Note content", "bookingId": "..." },
  "message": "Note fetched successfully.",
  "success": true
}
```

---

## Reports Module

### API 1: Create Report

POST /api/v1/reports/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`
**Request Body:**

```json
{
  "subject": "Report subject",
  "description": "Report details",
  "attachment": "<file>"
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "message": "Report created successfully.",
  "success": true
}
```

### API 2: Get All Reports (Admin)

GET /api/v1/reports/admin
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [{ "_id": "...", "subject": "...", "status": "pending" }],
  "message": "Reports fetched successfully.",
  "success": true
}
```

### API 3: Get Report by ID (Admin)

GET /api/v1/reports/admin/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Response (Success):**

```json
{
  "statusCode": 200,
  "data": { "_id": "...", "subject": "...", "status": "pending" },
  "message": "Report fetched successfully.",
  "success": true
}
```

### API 4: Resolve Report (Admin)

PUT /api/v1/reports/admin/:id/resolve
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`
**Request Body:**

```json
{
  "resolution": "Resolved details"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Report resolved successfully.",
  "success": true
}
```

---

## Notifications Module

### API 1: Get User Notifications

GET /api/v1/notifications/user
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 2: Mark User Notification as Read

PATCH /api/v1/notifications/user/:notificationId/read
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 3: Mark All User Notifications as Read

PATCH /api/v1/notifications/user/read-all
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 4: Delete User Notification

DELETE /api/v1/notifications/user/:notificationId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 5: Get Provider Notifications

GET /api/v1/notifications/provider
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 6: Mark Provider Notification as Read

PATCH /api/v1/notifications/provider/:notificationId/read
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 7: Get Admin Notifications

GET /api/v1/notifications/admin
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

---

## Bookings Module

### API 1: Get User Bookings

GET /api/v1/bookings/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 2: Create Booking for Service

POST /api/v1/bookings/service/:serviceId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 3: Get Cancellation Reasons

GET /api/v1/bookings/cancellation-reasons
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 4: Sync Loyalty Progress

POST /api/v1/bookings/sync-loyalty
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 5: Debug Booking Status

GET /api/v1/bookings/debug-status
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 6: Get Booking By ID

GET /api/v1/bookings/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 7: Cancel Booking

PATCH /api/v1/bookings/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 8: Update Booking Status (Provider)

PATCH /api/v1/bookings/:bookingId/status
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 9: Add Booking Rating

POST /api/v1/bookings/:bookingId/rating
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 10: Mark Booking Completed

PATCH /api/v1/bookings/:bookingId/complete
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

---

## Reviews Module

### API 1: Get Service Reviews

GET /api/v1/reviews/service/:serviceId

### API 2: Get Provider Reviews

GET /api/v1/reviews/provider/:providerId

### API 3: Create Review for Booking

POST /api/v1/reviews/booking/:bookingId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

---

## Service Categories Module

### API 1: Get All Service Categories

GET /api/v1/service-categories/

### API 2: Get Service Category by ID or Slug

GET /api/v1/service-categories/:identifier

### API 3: Create Service Category (Admin)

POST /api/v1/service-categories/
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

### API 4: Update Service Category (Admin)

PUT /api/v1/service-categories/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

### API 5: Delete Service Category (Admin)

DELETE /api/v1/service-categories/:id
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

### API 6: Reorder Categories (Admin)

POST /api/v1/service-categories/reorder
**Headers:**
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

---

## Provider Services Module

### API 1: Get All Services

GET /api/v1/services/

### API 2: Create Service

POST /api/v1/services/
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 3: Get Popular Services

GET /api/v1/services/popular

### API 4: Search Services

GET /api/v1/services/search

### API 5: Get Services by Location

GET /api/v1/services/location

### API 6: Get Services by Category

GET /api/v1/services/category/:category

### API 7: Get User Services

GET /api/v1/services/user
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 8: Get Service by ID

GET /api/v1/services/:serviceId

### API 9: Update Service

PATCH /api/v1/services/:serviceId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 10: Delete Service

DELETE /api/v1/services/:serviceId
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 11: Update Service Status

PATCH /api/v1/services/:serviceId/status
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

### API 12: Get Service Bookings

GET /api/v1/services/:serviceId/bookings
**Headers:**
`Authorization: Bearer <JWT_TOKEN>`

---

# 🚀 API Documentation

---

## Auth Module

### API 1: Request Password Reset OTP

POST /api/v1/auth/forgot-password

**Request Body:**

```json
{
  "email": "user@example.com"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com",
    "expiresIn": "10 minutes",
    "message": "OTP sent successfully"
  },
  "message": "Password reset OTP sent to your email",
  "success": true
}
```


### API 1: Request Password Resend OTP

POST /api/v1/auth/resend-reset-otp

**Request Body:**

```json
{
  "email": "user@example.com"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com",
    "expiresIn": "10 minutes",
    "message": "OTP sent successfully"
  },
  "message": "Password reset OTP sent to your email",
  "success": true
}
```
```json
{
  "email": "user@example.com"
}
```

**Response (Success):**
```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com"
  },
  "message": "Password reset OTP resent successfully",
  "success": true
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com",
    "expiresIn": "10 minutes",
    "message": "OTP sent successfully"
  },
  "message": "Password reset OTP sent to your email",
  "success": true
}
```

**Response (Rate Limited):**

```json
{
  "statusCode": 429,
  "message": "Too many failed attempts. Try again in 12 minutes.",
  "success": false
}
```

### API 2: Verify Reset OTP

POST /api/v1/auth/verify-reset-otp

**Request Body:**

```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com",
    "verified": true
  },
  "message": "OTP verified successfully",
  "success": true
}
```

**Response (Invalid OTP):**

```json
{
  "statusCode": 400,
  "message": "Invalid or expired OTP.",
  "success": false
}
```

### API 3: Reset Password

POST /api/v1/auth/reset-password

**Request Body:**

```json
{
  "email": "user@example.com",
  "otp": "123456",
  "newPassword": "newStrongPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Password reset successfully.",
  "success": true
}
```

**Response (Invalid OTP):**

```json
{
  "statusCode": 400,
  "message": "Invalid or expired OTP.",
  "success": false
}
```

### API 4: Login

POST /api/v1/auth/login

**Request Body:**

```json
{
  "email": "user@example.com",
  "password": "userPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "_id": "...",
      "email": "user@example.com",
      "role": "user"
      // ...other user fields
    }
  },
  "message": "Login successful.",
  "success": true
}
```

**Response (Invalid Credentials):**

```json
{
  "statusCode": 401,
  "message": "Invalid email or password.",
  "success": false
}
```

### API 5: Register User

POST /api/v1/auth/register

**Request Body:**

```json
{
  "email": "user@example.com",
  "password": "userPassword123",
  "name": "John Doe"
  // ...other fields
}
```

**Response (Success):**

```json
{
  "statusCode": 201,
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "_id": "...",
      "email": "user@example.com",
      "role": "user"
      // ...other user fields
    }
  },
  "message": "Registration successful.",
  "success": true
}
```

**Response (Email Exists):**

```json
{
  "statusCode": 409,
  "message": "Email already registered.",
  "success": false
}
```

### API 6: Get Current User

GET /api/v1/auth/me

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "user@example.com",
    "role": "user"
    // ...other user fields
  },
  "message": "User profile fetched successfully.",
  "success": true
}
```

**Response (Unauthorized):**

```json
{
  "statusCode": 401,
  "message": "Unauthorized.",
  "success": false
}
```

### API 7: Change Password

POST /api/v1/auth/change-password

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Request Body:**

```json
{
  "oldPassword": "oldPassword123",
  "newPassword": "newStrongPassword123"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Password changed successfully.",
  "success": true
}
```

**Response (Invalid Old Password):**

```json
{
  "statusCode": 400,
  "message": "Old password is incorrect.",
  "success": false
}
```

---

## Points Module

### API 1: Get Points Pricing

GET /api/v1/points/pricing

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "points": 100,
      "price": 5.0,
      "currency": "USD"
    },
    {
      "_id": "...",
      "points": 500,
      "price": 20.0,
      "currency": "USD"
    }
  ],
  "message": "Points pricing fetched successfully.",
  "success": true
}
```

---

### API 2: Get Points Balance

GET /api/v1/points/balance

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "points": 350
  },
  "message": "Points balance fetched successfully.",
  "success": true
}
```

---

### API 3: Purchase Points

POST /api/v1/points/purchase

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Request Body:**

```json
{
  "packageId": "..."
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "transactionId": "...",
    "points": 100,
    "newBalance": 450
  },
  "message": "Points purchased successfully.",
  "success": true
}
```

**Response (Invalid Package):**

```json
{
  "statusCode": 400,
  "message": "Invalid points package.",
  "success": false
}
```

---

## Subscription Module

### API 1: Get Subscription Pricing

GET /api/v1/subscriptions/pricing

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "name": "Premium",
      "price": 19.99,
      "duration": "1 month"
    }
  ],
  "message": "Subscription pricing fetched successfully.",
  "success": true
}
```

---

### API 2: Subscribe to Premium

POST /api/v1/subscriptions/subscribe

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Request Body:**

```json
{
  "paymentMethod": "stripe",
  "paymentReference": "pi_1234567890"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "subscriptionId": "...",
    "plan": "Premium",
    "expiresAt": "2025-11-14T00:00:00.000Z"
  },
  "message": "Subscription activated successfully.",
  "success": true
}
```

**Response (Already Subscribed):**

```json
{
  "statusCode": 409,
  "message": "User already has an active subscription.",
  "success": false
}
```

---

### API 3: Get My Subscription

GET /api/v1/subscriptions/my-subscription

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "plan": "Premium",
    "expiresAt": "2025-11-14T00:00:00.000Z"
  },
  "message": "Subscription info fetched successfully.",
  "success": true
}
```

**Response (No Subscription):**

```json
{
  "statusCode": 404,
  "message": "No active subscription found.",
  "success": false
}
```

---

## Payout Module

### API 1: Request Withdrawal (Provider)

POST /api/v1/payouts/request

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Request Body:**

```json
{
  "amount": 100,
  "paymentMethod": "bank_transfer"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "payoutId": "...",
    "amount": 100,
    "status": "pending"
  },
  "message": "Withdrawal request submitted.",
  "success": true
}
```

**Response (Insufficient Balance):**

```json
{
  "statusCode": 400,
  "message": "Insufficient balance for withdrawal.",
  "success": false
}
```

---

### API 2: Admin - Get All Payout Requests

GET /api/v1/payouts/admin/all

**Headers:**

`Authorization: Bearer <ADMIN_JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "user": { "_id": "...", "email": "provider@example.com" },
      "amount": 100,
      "status": "pending",
      "requestedAt": "2025-10-14T12:00:00.000Z"
    }
  ],
  "message": "All payout requests fetched successfully.",
  "success": true
}
```

---

### API 3: Admin - Approve Withdrawal

PATCH /api/v1/payouts/admin/approve/:payoutId

**Headers:**

`Authorization: Bearer <ADMIN_JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "message": "Payout approved successfully.",
  "success": true
}
```

**Response (Not Found):**

```json
{
  "statusCode": 404,
  "message": "Payout request not found.",
  "success": false
}
```

---

## Transaction Module (Admin)

### API 1: Transaction Dashboard

GET /api/v1/transactions/admin/dashboard

**Headers:**

`Authorization: Bearer <ADMIN_JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "totalRevenue": 1200.5,
    "totalTransactions": 150,
    "pointsPurchased": 10000,
    "subscriptions": 50
  },
  "message": "Dashboard analytics fetched successfully.",
  "success": true
}
```

---

### API 2: All Transactions

GET /api/v1/transactions/admin/all?page=1&limit=20&type=points_purchase&status=completed

**Headers:**

`Authorization: Bearer <ADMIN_JWT_TOKEN>`

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "transactions": [
      {
        "_id": "...",
        "user": { "_id": "...", "email": "user@example.com" },
        "type": "points_purchase",
        "amount": 20.0,
        "status": "completed",
        "createdAt": "2025-10-14T12:00:00.000Z"
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 20
  },
  "message": "Transactions fetched successfully.",
  "success": true
}
```

---

## User Module

### API 1: Get Provider Profile

GET /api/v1/users/provider/:providerId

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "name": "Provider Name",
    "bio": "...",
    "services": [{ "_id": "...", "name": "Service 1" }]
    // ...other provider fields
  },
  "message": "Provider profile fetched successfully.",
  "success": true
}
```

---

### API 2: Get All Providers

GET /api/v1/users/providers

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "name": "Provider Name",
      "bio": "..."
      // ...other provider fields
    }
  ],
  "message": "Providers fetched successfully.",
  "success": true
}
```

---

### API 3: Get/Update/Delete Current User

GET /api/v1/users/current-user
PATCH /api/v1/users/update-user
PATCH /api/v1/users/update-avatar
DELETE /api/v1/users/delete-user

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Response (Get Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "user@example.com",
    "name": "John Doe"
    // ...other user fields
  },
  "message": "User profile fetched successfully.",
  "success": true
}
```

**Response (Update Success):**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "...",
    "email": "user@example.com",
    "name": "John Doe Updated"
    // ...other user fields
  },
  "message": "User profile updated successfully.",
  "success": true
}
```

**Response (Delete Success):**

```json
{
  "statusCode": 200,
  "message": "User deleted successfully.",
  "success": true
}
```

---

### API 4: Feature Videos (Provider)

GET /api/v1/users/feature-videos
POST /api/v1/users/feature-videos
DELETE /api/v1/users/feature-videos/:videoId

**Headers:**

`Authorization: Bearer <JWT_TOKEN>`

**Response (Get Success):**

```json
{
  "statusCode": 200,
  "data": [
    {
      "_id": "...",
      "url": "https://.../video.mp4",
      "uploadedAt": "2025-10-14T12:00:00.000Z"
    }
  ],
  "message": "Feature videos fetched successfully.",
  "success": true
}
```

**Response (Upload Success):**

```json
{
  "statusCode": 201,
  "data": {
    "_id": "...",
    "url": "https://.../video.mp4"
  },
  "message": "Feature video uploaded successfully.",
  "success": true
}
```

**Response (Delete Success):**

```json
{
  "statusCode": 200,
  "message": "Feature video deleted successfully.",
  "success": true
}
```

```

```
