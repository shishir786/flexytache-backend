# Your 3 Essential Loyalty APIs

Base URL: `http://localhost:2500/api/v1/loyalty`

## 🎯 **API 1: Get Loyalty Progress**

**Route:** `GET /progress`
**Authentication:** Cookie or JWT Token
**Request Body:** None

```bash
curl -X GET "http://localhost:2500/api/v1/loyalty/progress" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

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

## 🎫 **API 2: Get Your Coupons**

**Route:** `GET /coupons/history`
**Authentication:** Cookie or JWT Token
**Request Body:** None

```bash
curl -X GET "http://localhost:2500/api/v1/loyalty/coupons/history" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN"
```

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

## 🚀 **API 3: Activate Coupon (Auto-Apply for Next Booking)**

**Route:** `POST /coupons/activate`
**Authentication:** Cookie or JWT Token
**Request Body:**

```json
{
  "couponId": "68e6f61cfa58cb05e1978495"
}
```

```bash
curl -X POST "http://localhost:2500/api/v1/loyalty/coupons/activate" \
  -H "Cookie: accessToken=YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "couponId": "68e6f61cfa58cb05e1978495"
  }'
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "couponId": "68e6f61cfa58cb05e1978495",
    "couponCode": "LOYALTYT121F4EE2DW2",
    "title": "Loyalty Discount Coupon",
    "description": "Congratulations! You've earned a discount for your loyalty!",
    "discountValue": 10,
    "activatedAt": "2025-10-09T14:30:00.000Z",
    "message": "Coupon activated! You'll get 10% discount on your next booking."
  },
  "message": "Coupon activated successfully - will apply to your next booking",
  "success": true
}
```

---

## ✅ **What Happens Automatically:**

### **After Activating a Coupon:**

1. ✅ Coupon is marked as activated for the specific booking
2. ✅ When payment is processed for that booking, 10% discount is automatically applied
3. ✅ User pays 90%, provider receives full 100%
4. ✅ Platform covers the 10% discount through reduced commission
5. ✅ Coupon is automatically marked as used after payment

### **When Completing Bookings:**

1. ✅ Loyalty progress automatically updates (+1 booking)
2. ✅ Points automatically awarded (+10 points per booking)
3. ✅ Coupon automatically generated when you reach 5 bookings
4. ✅ Counter automatically resets to 0 after coupon generation
5. ✅ Premium status automatically synced from subscription

### **Booking Payment with Activated Coupon:**

1. ✅ System automatically detects activated coupon for the booking
2. ✅ Discount automatically calculated and applied
3. ✅ Payment automatically processed with discount
4. ✅ Coupon automatically marked as redeemed

---

## 🎯 **Simple Workflow:**

1. **Check Progress**: Call API 1 to see how many bookings you need for next coupon
2. **Get Coupons**: Call API 2 to see available coupons when you earn them
3. **Activate Coupon**: Call API 3 with coupon code and booking ID
4. **Book & Pay**: Discount automatically applied during payment process

**That's it! Everything else is automatic.** 🎉

---

## 📱 **Frontend Integration Example:**

```javascript
// 1. Get loyalty progress
const progress = await fetch("/api/v1/loyalty/progress", {
  credentials: "include",
}).then((r) => r.json());

// 2. Get available coupons
const coupons = await fetch("/api/v1/loyalty/coupons/history", {
  credentials: "include",
}).then((r) => r.json());

// 3. Activate coupon for next booking (much simpler!)
const activateCoupon = async (couponId) => {
  return await fetch("/api/v1/loyalty/coupons/activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ couponId }),
  }).then((r) => r.json());
};
```

These 3 APIs are all you need! The rest happens automatically in the background. 🚀
