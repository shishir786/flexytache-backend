# Provider Loyalty Program API Documentation

## Overview

The Provider Loyalty Program rewards providers based on completed services. Providers earn rewards, tier advancement, and coupons as they complete more bookings.

## Features

### 🎯 **Reward Tiers**

- **Tier 1**: 5 Services → 5% platform fee discount
- **Tier 2**: 10 Services → 10% platform fee discount + special offers
- **Tier 3**: 15 Services → 15% platform fee discount + premium badge + special offers
- **Tier 4**: 25 Services → 20% platform fee discount + 5% service discount + VIP benefits

### 🎫 **Coupon System**

- Auto-generated coupons for tier achievements
- 7-day expiration by default
- Maximum 5 active coupons per user
- Platform fee discounts and service discounts

### 📈 **Progress Tracking**

- Real-time progress towards next tier
- Service completion counter
- Points earned for various actions
- Comprehensive statistics

## API Endpoints

### Public Endpoints

#### Get Loyalty Program Information

```http
GET /api/v1/loyalty/program-info
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "programName": "Provider Loyalty Program",
    "isActive": true,
    "rewardTiers": [
      {
        "id": 1,
        "name": "5 Services Reward",
        "description": "Complete 5 services to unlock 5% discount on platform fees",
        "servicesRequired": 5,
        "benefits": {
          "platformFeeDiscount": 5,
          "discountPercentage": 0,
          "premiumBadge": false,
          "specialOffers": false
        },
        "badgeColor": "bronze",
        "icon": "star"
      }
    ],
    "pointRewards": {
      "serviceCompletion": 10,
      "firstBooking": 50,
      "referral": 100
    }
  }
}
```

### Protected Endpoints (Require Authentication)

#### Get User's Loyalty Progress

```http
GET /api/v1/loyalty/progress
Authorization: Bearer <token>
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "progress": {
      "totalServicesCompleted": 3,
      "currentTierLevel": 0,
      "nextTierProgress": {
        "servicesNeeded": 5,
        "currentProgress": 3,
        "progressPercentage": 60
      }
    },
    "currentTier": null,
    "nextTier": {
      "id": 1,
      "name": "5 Services Reward",
      "servicesRequired": 5,
      "benefits": {...}
    },
    "activeBenefits": {
      "platformFeeDiscount": 0,
      "discountPercentage": 0,
      "premiumBadge": false,
      "specialOffers": false
    },
    "achievedTiers": [],
    "activeCoupons": [
      {
        "id": "coupon_id",
        "code": "LOYALTYT1ABC123",
        "title": "5% Platform Fee Discount",
        "description": "Get 5% discount on platform fees",
        "discountType": "platform_fee",
        "discountValue": 5,
        "expiresAt": "2025-10-16T00:00:00.000Z",
        "daysRemaining": 7
      }
    ],
    "statistics": {
      "totalPointsEarned": 30,
      "totalCouponsGenerated": 1,
      "totalCouponsRedeemed": 0
    }
  }
}
```

#### Update Service Completion

```http
POST /api/v1/loyalty/service-completion
Authorization: Bearer <token>
Content-Type: application/json

{
  "bookingId": "booking_id_here",
  "completedBy": "provider"
}
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "servicesCompleted": 5,
    "currentTierLevel": 1,
    "progress": {
      "servicesNeeded": 10,
      "currentProgress": 5,
      "progressPercentage": 50
    },
    "tierAdvancement": {
      "newTierAchieved": true,
      "currentTier": 1
    },
    "pointsEarned": 10,
    "newCoupon": {
      "code": "LOYALTYT1ABC123",
      "title": "5% Platform Fee Discount",
      "description": "Get 5% discount on platform fees",
      "expiresAt": "2025-10-16T00:00:00.000Z"
    }
  },
  "message": "Congratulations! You've achieved a new tier and earned 10 points!"
}
```

#### Validate Coupon

```http
POST /api/v1/loyalty/coupons/validate
Authorization: Bearer <token>
Content-Type: application/json

{
  "couponCode": "LOYALTYT1ABC123",
  "bookingAmount": 100,
  "platformFee": 10
}
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "isValid": true,
    "coupon": {
      "code": "LOYALTYT1ABC123",
      "title": "5% Platform Fee Discount",
      "description": "Get 5% discount on platform fees",
      "discountType": "platform_fee",
      "discountValue": 5,
      "expiresAt": "2025-10-16T00:00:00.000Z"
    },
    "discount": {
      "amount": 0.5,
      "currency": "EUR",
      "applicableAmount": 100,
      "platformFeeDiscount": 0.5
    },
    "terms": {
      "minBookingAmount": 0,
      "applicableServices": [],
      "maxUsageCount": 1,
      "currentUsageCount": 0
    }
  }
}
```

#### Redeem Coupon

```http
POST /api/v1/loyalty/coupons/redeem
Authorization: Bearer <token>
Content-Type: application/json

{
  "couponCode": "LOYALTYT1ABC123",
  "bookingId": "booking_id_here"
}
```

#### Get Coupon History

```http
GET /api/v1/loyalty/coupons/history?page=1&limit=10&status=all
Authorization: Bearer <token>
```

**Query Parameters:**

- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `status` (optional): Filter by status - `all`, `active`, `used`, `expired` (default: all)

## Integration with Booking System

To automatically track service completions, add this to your booking completion flow:

```javascript
// After booking is completed by provider
const loyaltyResponse = await fetch("/api/v1/loyalty/service-completion", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${providerToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    bookingId: booking._id,
    completedBy: "provider",
  }),
});

const loyaltyData = await loyaltyResponse.json();

// Check if new tier was achieved or coupon generated
if (loyaltyData.data.tierAdvancement.newTierAchieved) {
  // Show congratulations message
  // Display new coupon if generated
}
```

## Coupon Integration in Booking Flow

```javascript
// 1. Validate coupon before applying
const validateResponse = await fetch("/api/v1/loyalty/coupons/validate", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${userToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    couponCode: "LOYALTYT1ABC123",
    bookingAmount: 100,
    platformFee: 10,
  }),
});

// 2. Apply discount to booking
const discountAmount = validateResponse.data.discount.amount;

// 3. After successful payment, redeem coupon
await fetch("/api/v1/loyalty/coupons/redeem", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${userToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    couponCode: "LOYALTYT1ABC123",
    bookingId: booking._id,
  }),
});
```

## Database Models

### LoyaltyConfig

- Program settings and tier configurations
- Coupon expiration settings
- Point reward amounts

### UserLoyalty

- Individual user progress tracking
- Tier achievements and benefits
- Statistics and progress percentage

### LoyaltyCoupon

- Generated coupons with expiration
- Usage tracking and redemption
- Discount calculations and terms

## Security & Validation

- ✅ User authentication required for all protected endpoints
- ✅ Coupon ownership validation
- ✅ Expiration date checks
- ✅ Usage limit enforcement
- ✅ Booking ownership validation for redemption

## Error Handling

Common error responses:

- `401`: User not authenticated
- `403`: Insufficient permissions (non-providers can't earn service completion points)
- `404`: Coupon not found or doesn't belong to user
- `400`: Invalid coupon, expired, or already used
- `500`: Server errors during processing

---

**Note**: The loyalty program is automatically initialized on server startup with default tiers and settings. Providers start earning rewards immediately after the first completed service.
