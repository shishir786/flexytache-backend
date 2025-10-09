# Loyalty Program API Routes Documentation

Base URL: `http://localhost:2500/api/v1/loyalty`

## 📋 **All API Routes Overview**

### Public Routes (No Authentication Required)

1. `GET /program-info` - Get loyalty program configuration

### Protected Routes (JWT Authentication Required)

2. `GET /progress` - Get user's loyalty progress
3. `POST /booking-completion` - Update booking completion
4. `GET /coupons/history` - Get user's coupon history
5. `POST /coupons/activate` - Activate coupon for next booking
6. `POST /coupons/validate` - Validate coupon for booking
7. `POST /coupons/redeem` - Redeem activated coupon

### Booking Integration Routes (JWT Authentication Required)

8. `GET /api/v1/bookings/debug-status` - Debug booking status (check what bookings you have)
9. `POST /api/v1/bookings/sync-loyalty` - Sync existing completed bookings with loyalty system

---

## 🔓 **Public Routes**

### 1. Get Loyalty Program Info

```
GET /api/v1/loyalty/program-info
```

**Request Body:** None

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "programName": "User Loyalty Program",
    "description": "Complete bookings to earn discount coupons",
    "isActive": true,
    "requirements": {
      "premiumMembers": 4,
      "nonPremiumMembers": 5
    },
    "couponDetails": {
      "discountPercentage": 10,
      "expirationDays": 7,
      "title": "Loyalty Discount Coupon",
      "description": "Congratulations! You've earned a discount for your loyalty!"
    },
    "pointRewards": {
      "bookingCompletion": 10,
      "firstBooking": 50,
      "referral": 100
    },
    "commissionRates": {
      "premiumMembers": 13,
      "nonPremiumMembers": 15
    }
  },
  "message": "Loyalty program information retrieved successfully",
  "success": true
}
```

---

## 🔐 **Protected Routes (Require JWT Token)**

### 2. Get User's Loyalty Progress

```
GET /api/v1/loyalty/progress
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Request Body:** None

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "progress": {
      "totalBookingsCompleted": 8,
      "bookingsTowardNextCoupon": 2,
      "requiredBookings": 4,
      "progressPercentage": 50,
      "isPremiumMember": true,
      "discountPercentage": 10,
      "couponExpiryDays": 7
    },
    "activeCoupons": [
      {
        "id": "670123abc456def789",
        "code": "LOYALTY1ABC123DEF",
        "title": "Loyalty Discount Coupon",
        "description": "Congratulations! You've earned a discount for your loyalty!",
        "discountType": "percentage",
        "discountValue": 10,
        "expiresAt": "2025-10-16T10:30:00.000Z",
        "isActivated": false,
        "canBeActivated": true,
        "daysRemaining": 7
      }
    ],
    "statistics": {
      "totalPointsEarned": 150,
      "totalCouponsGenerated": 2,
      "totalCouponsRedeemed": 1
    }
  },
  "message": "User loyalty progress retrieved successfully",
  "success": true
}
```

### 3. Update Booking Completion

```
POST /api/v1/loyalty/booking-completion
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**

```json
{
  "bookingId": "670123abc456def789"
}
```

**Response (Without Coupon Generation):**

```json
{
  "statusCode": 200,
  "data": {
    "totalBookingsCompleted": 9,
    "bookingsTowardNextCoupon": 3,
    "requiredBookings": 4,
    "progressPercentage": 75,
    "isPremiumMember": true,
    "couponGeneration": {
      "couponGenerated": false,
      "counterReset": false
    },
    "pointsEarned": 10,
    "newCoupon": null
  },
  "message": "Booking completed! You earned 10 points. 1 more bookings until your next coupon.",
  "success": true
}
```

**Response (With Coupon Generation):**

```json
{
  "statusCode": 200,
  "data": {
    "totalBookingsCompleted": 10,
    "bookingsTowardNextCoupon": 0,
    "requiredBookings": 4,
    "progressPercentage": 0,
    "isPremiumMember": true,
    "couponGeneration": {
      "couponGenerated": true,
      "counterReset": true
    },
    "pointsEarned": 10,
    "newCoupon": {
      "code": "LOYALTY1XYZ789ABC",
      "title": "Loyalty Discount Coupon",
      "description": "Premium member reward: earned after 4 completed bookings!",
      "discountValue": 10,
      "expiresAt": "2025-10-16T10:30:00.000Z",
      "canBeActivated": true
    }
  },
  "message": "Congratulations! You've earned a discount coupon and 10 points! Your booking counter has reset.",
  "success": true
}
```

### 4. Get Coupon History

```
GET /api/v1/loyalty/coupons/history?page=1&limit=10&status=all
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `status` (optional): Filter by status - "all", "active", "activated", "used", "expired" (default: "all")

**Request Body:** None

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "coupons": [
      {
        "id": "670123abc456def789",
        "code": "LOYALTY1ABC123DEF",
        "title": "Loyalty Discount Coupon",
        "description": "Premium member reward: earned after 4 completed bookings!",
        "discountType": "percentage",
        "discountValue": 10,
        "isUsed": false,
        "isActivated": true,
        "usedAt": null,
        "activatedAt": "2025-10-09T14:30:00.000Z",
        "expiresAt": "2025-10-16T10:30:00.000Z",
        "isExpired": false,
        "isPremiumMember": true,
        "generatedFrom": {
          "tierId": 1,
          "tierName": "Loyalty Member",
          "achievementDate": "2025-10-09T10:30:00.000Z"
        },
        "usedInBooking": null,
        "activatedForBooking": "670456def789abc123",
        "paymentDetails": {
          "pointsDeductedFromUser": 0,
          "providerFullPaymentAmount": 0,
          "commissionRateApplied": 0
        },
        "createdAt": "2025-10-09T10:30:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalCoupons": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  },
  "message": "User coupon history retrieved successfully",
  "success": true
}
```

### 5. Activate Coupon for Next Booking

```
POST /api/v1/loyalty/coupons/activate
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**

```json
{
  "couponCode": "LOYALTY1ABC123DEF",
  "bookingId": "670456def789abc123"
}
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "couponCode": "LOYALTY1ABC123DEF",
    "title": "Loyalty Discount Coupon",
    "description": "Premium member reward: earned after 4 completed bookings!",
    "discountValue": 10,
    "activatedAt": "2025-10-09T14:30:00.000Z",
    "activatedForBooking": "670456def789abc123",
    "message": "Coupon activated! You'll get 10% discount on your next booking."
  },
  "message": "Coupon activated for next booking successfully",
  "success": true
}
```

### 6. Validate Coupon for Booking

```
POST /api/v1/loyalty/coupons/validate
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**

```json
{
  "couponCode": "LOYALTY1ABC123DEF",
  "bookingAmount": 100,
  "platformFee": 5
}
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "isValid": true,
    "coupon": {
      "code": "LOYALTY1ABC123DEF",
      "title": "Loyalty Discount Coupon",
      "description": "Premium member reward: earned after 4 completed bookings!",
      "discountType": "percentage",
      "discountValue": 10,
      "expiresAt": "2025-10-16T10:30:00.000Z",
      "isActivated": true,
      "isPremiumMember": true
    },
    "discount": {
      "amount": 10,
      "currency": "EUR",
      "applicableAmount": 100,
      "userPayment": 90,
      "providerFullPayment": 100,
      "commissionRate": 13
    },
    "terms": {
      "minBookingAmount": 0,
      "applicableServices": [],
      "maxUsageCount": 1,
      "currentUsageCount": 0
    }
  },
  "message": "Coupon is valid and activated",
  "success": true
}
```

### 7. Redeem Coupon

```
POST /api/v1/loyalty/coupons/redeem
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body:**

```json
{
  "couponCode": "LOYALTY1ABC123DEF",
  "bookingId": "670456def789abc123",
  "bookingAmount": 100,
  "pointsToUse": 0
}
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "couponCode": "LOYALTY1ABC123DEF",
    "discountType": "percentage",
    "discountValue": 10,
    "redeemedAt": "2025-10-09T15:30:00.000Z",
    "bookingId": "670456def789abc123",
    "paymentBreakdown": {
      "originalAmount": 100,
      "discountAmount": 10,
      "userPayment": 90,
      "providerFullPayment": 100,
      "commissionRate": 13,
      "pointsDeducted": 0
    }
  },
  "message": "Coupon redeemed successfully! User pays 90%, provider receives full amount.",
  "success": true
}
```

---

## 🚨 **Error Responses**

### Authentication Error (401)

```json
{
  "statusCode": 401,
  "data": null,
  "message": "User not authenticated",
  "success": false
}
```

### Validation Error (400)

```json
{
  "statusCode": 400,
  "data": null,
  "message": "Booking ID is required",
  "success": false
}
```

### Coupon Not Found (404)

```json
{
  "statusCode": 404,
  "data": null,
  "message": "Coupon not found or doesn't belong to you",
  "success": false
}
```

### Coupon Already Used (400)

```json
{
  "statusCode": 400,
  "data": null,
  "message": "Coupon is not valid for redemption or not activated",
  "success": false
}
```

---

## 🧪 **Testing Examples with cURL**

### Get Program Info (Public)

```bash
curl -X GET "http://localhost:2500/api/v1/loyalty/program-info"
```

### Get User Progress (Protected)

```bash
# Using Authorization Header
curl -X GET "http://localhost:2500/api/v1/loyalty/progress" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Using Cookies
curl -X GET "http://localhost:2500/api/v1/loyalty/progress" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

### Debug Booking Status (Check what bookings you have)

```bash
# Using Authorization Header
curl -X GET "http://localhost:2500/api/v1/bookings/debug-status" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Using Cookies
curl -X GET "http://localhost:2500/api/v1/bookings/debug-status" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

### Sync Loyalty Progress (Update existing completed bookings)

```bash
# Using Authorization Header
curl -X POST "http://localhost:2500/api/v1/bookings/sync-loyalty" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"

# Using Cookies
curl -X POST "http://localhost:2500/api/v1/bookings/sync-loyalty" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

### Complete a Booking

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/booking-completion" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"bookingId": "670123abc456def789"}'
```

### Activate Coupon

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/coupons/activate" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"couponCode": "LOYALTY1ABC123DEF", "bookingId": "670456def789abc123"}'
```

### Validate Coupon

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/coupons/validate" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"couponCode": "LOYALTY1ABC123DEF", "bookingAmount": 100}'
```

### Redeem Coupon

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/coupons/redeem" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"couponCode": "LOYALTY1ABC123DEF", "bookingId": "670456def789abc123", "bookingAmount": 100}'
```

---

## 📊 **Business Logic Summary**

1. **Counter System**: Users earn coupons after 4 (premium) or 5 (non-premium) bookings
2. **Reset Mechanism**: Counter resets to 0 after coupon generation
3. **Admin Control**: All parameters (bookings required, discount %, expiry days) are configurable
4. **Activation Required**: Coupons must be activated before use
5. **Payment Logic**: User pays 90%, provider gets 100%, platform covers 10% through commission
6. **Expiry**: Coupons expire after 7 days (admin configurable)

This documentation covers all loyalty API routes with complete request/response examples! 🚀
