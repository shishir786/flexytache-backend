# Simple Loyalty API Routes

Base URL: `http://localhost:2500/api/v1/loyalty`

## 🎯 **3 Essential APIs (Everything Else is Automatic)**

### 1. Get Loyalty Progress 📊

```
GET /api/v1/loyalty/progress
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
OR
Cookie: accessToken=<JWT_TOKEN>
```

**Request Body:** None

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "progress": {
      "totalBookingsCompleted": 3,
      "bookingsTowardNextCoupon": 3,
      "requiredBookings": 5,
      "progressPercentage": 60,
      "isPremiumMember": false,
      "discountPercentage": 10,
      "couponExpiryDays": 7
    },
    "activeCoupons": [
      {
        "id": "670123abc456def789",
        "code": "LOYALTY1ABC123DEF",
        "title": "Loyalty Discount Coupon",
        "discountValue": 10,
        "expiresAt": "2025-10-16T10:30:00.000Z",
        "isActivated": false,
        "daysRemaining": 7
      }
    ],
    "statistics": {
      "totalPointsEarned": 30,
      "totalCouponsGenerated": 1,
      "totalCouponsRedeemed": 0
    }
  },
  "message": "User loyalty progress retrieved successfully",
  "success": true
}
```

---

### 2. Get Available Coupons 🎫

```
GET /api/v1/loyalty/coupons/history
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
OR
Cookie: accessToken=<JWT_TOKEN>
```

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
        "description": "Congratulations! You've earned a discount for your loyalty!",
        "discountType": "percentage",
        "discountValue": 10,
        "isUsed": false,
        "isActivated": false,
        "expiresAt": "2025-10-16T10:30:00.000Z",
        "isExpired": false,
        "createdAt": "2025-10-09T10:30:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalCoupons": 1
    }
  },
  "message": "User coupon history retrieved successfully",
  "success": true
}
```

---

### 3. Activate Coupon 🚀

```
POST /api/v1/loyalty/coupons/activate
```

**Headers:**

```
Authorization: Bearer <JWT_TOKEN>
OR
Cookie: accessToken=<JWT_TOKEN>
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
    "discountValue": 10,
    "activatedAt": "2025-10-09T14:30:00.000Z",
    "activatedForBooking": "670456def789abc123",
    "message": "Coupon activated! You'll get 10% discount on your next booking."
  },
  "message": "Coupon activated for next booking successfully",
  "success": true
}
```

---

## 🔄 **What Happens Automatically:**

### ✅ **When User Completes a Booking:**

- Loyalty progress automatically updates (+1 booking)
- Points automatically awarded (+10 points)
- Coupon automatically generated when threshold reached (5 bookings for non-premium, 4 for premium)
- Counter automatically resets after coupon generation

### ✅ **When User Makes a Booking with Activated Coupon:**

- Discount automatically applied (10% off)
- Coupon automatically marked as used
- Provider gets full payment, platform covers discount
- User pays 90%, provider receives 100%

### ✅ **Background Processes:**

- Expired coupons automatically detected
- Premium status automatically synced from subscription
- Loyalty records automatically created for new users
- Points automatically tracked and accumulated

---

## 🧪 **Simple cURL Examples:**

### Get Loyalty Progress

```bash
curl -X GET "http://localhost:2500/api/v1/loyalty/progress" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

### Get Your Coupons

```bash
curl -X GET "http://localhost:2500/api/v1/loyalty/coupons/history" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

### Activate a Coupon

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/coupons/activate" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "couponCode": "LOYALTY1ABC123DEF",
    "bookingId": "670456def789abc123"
  }'
```

---

## 📱 **Frontend Integration Examples:**

### JavaScript/React Example

```javascript
// Get loyalty progress
const getLoyaltyProgress = async () => {
  const response = await fetch("/api/v1/loyalty/progress", {
    credentials: "include", // Includes cookies automatically
  });
  const data = await response.json();
  return data;
};

// Get coupons
const getCoupons = async () => {
  const response = await fetch("/api/v1/loyalty/coupons/history", {
    credentials: "include",
  });
  const data = await response.json();
  return data;
};

// Activate coupon
const activateCoupon = async (couponCode, bookingId) => {
  const response = await fetch("/api/v1/loyalty/coupons/activate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      couponCode,
      bookingId,
    }),
  });
  const data = await response.json();
  return data;
};
```

---

## 🎯 **Summary:**

**You only need these 3 APIs:**

1. **GET progress** - Shows user's loyalty status and available coupons
2. **GET coupons** - Lists all user's coupons (active, used, expired)
3. **POST activate** - Activates a coupon for a specific booking

**Everything else is automatic:**

- Loyalty updates when bookings complete
- Coupon generation when thresholds reached
- Point awards and tracking
- Discount application during booking payment
- Expiry management

**No manual sync needed** - the loyalty system now automatically integrates with booking completion!
