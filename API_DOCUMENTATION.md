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
