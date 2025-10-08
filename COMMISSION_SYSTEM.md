# Commission System Implementation

## Overview

Implemented a tiered commission system for the marketplace where the platform takes a percentage of booking payments based on provider membership status.

## Commission Rates

- **Premium Members**: 13% commission (87% goes to provider)
- **Standard Members**: 15% commission (85% goes to provider)

## How It Works

### 1. Points Transfer with Commission

When a booking is completed by both user and provider, the `transferPoints()` method in `providerBooking.model.js` automatically:

1. Checks provider's `isPremiumMember` status
2. Calculates commission based on membership tier
3. Deducts full booking amount from user
4. Adds reduced amount (after commission) to provider
5. Stores commission details in the booking record

### 2. New Database Fields

Added to `providerBooking` schema:

```javascript
commissionRate: Number,        // 0.13 or 0.15 based on membership
platformCommission: Number,   // Points taken as commission
providerEarnings: Number,      // Points actually received by provider
```

### 3. New API Endpoints

#### Points Management

- `POST /api/points/transfer-commission` - Manual commission transfer for bookings
- `GET /api/points/admin/commission-stats` - Admin commission statistics

#### Provider Earnings

- `GET /api/provider-bookings/earnings` - Provider earnings summary with commission breakdown

## API Usage Examples

### 1. Transfer Points with Commission

```javascript
POST /api/points/transfer-commission
{
  "providerBookingId": "booking_id_here"
}
```

**Response:**

```javascript
{
  "success": true,
  "data": {
    "bookingId": "...",
    "totalAmount": 100,
    "commissionRate": "13%",
    "platformCommission": 13,
    "providerEarnings": 87,
    "providerMembership": "Premium",
    "transferredAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### 2. Provider Earnings Summary

```javascript
GET /api/provider-bookings/earnings?period=month
```

**Response:**

```javascript
{
  "success": true,
  "data": {
    "summary": {
      "totalEarnings": 2350,
      "totalBookingValue": 2700,
      "totalCommissionPaid": 350,
      "totalTransactions": 27,
      "currentCommissionRate": "13%",
      "membershipType": "Premium",
      "commissionSavings": 54  // Savings from premium membership
    },
    "recentEarnings": [...],
    "monthlyBreakdown": [...]
  }
}
```

### 3. Admin Commission Statistics

```javascript
GET / api / points / admin / commission - stats;
```

**Response:**

```javascript
{
  "success": true,
  "data": {
    "overall": {
      "totalCommissionEarned": 1250,
      "totalProviderEarnings": 8750,
      "totalTransactions": 75,
      "totalBookingValue": 10000,
      "averageCommissionRate": "14.2%"
    },
    "membershipBreakdown": {
      "premium": {
        "totalCommission": 650,
        "totalEarnings": 4350,
        "transactionCount": 40,
        "membershipType": "Premium (13% commission)"
      },
      "standard": {
        "totalCommission": 600,
        "totalEarnings": 3400,
        "transactionCount": 35,
        "membershipType": "Standard (15% commission)"
      }
    },
    "recentTransactions": [...]
  }
}
```

## Automatic Processing

The commission system automatically activates when:

1. Both user and provider mark a booking as completed
2. The `checkAndTransferPoints()` method triggers
3. Points are transferred from user to provider with commission deducted

## Benefits for Providers

- **Premium Members** save 2% on commission fees
- Transparent earnings tracking
- Detailed commission breakdown
- Historical earnings analysis

## Benefits for Platform

- Automatic revenue generation
- Tiered membership incentives
- Comprehensive commission tracking
- Admin analytics dashboard

## Database Impact

All existing bookings continue to work normally. New commission fields are optional and only populated for new completed bookings.

## Implementation Notes

- Commission calculations use `Math.round()` to avoid decimal point issues
- All commission data is logged for audit purposes
- Provider membership status is checked at time of transfer
- System supports both manual and automatic point transfers
