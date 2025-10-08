# Stripe Payment Integration Guide

## Overview

This document outlines how to integrate Stripe payments for the points purchase system.

## Current Implementation Status

- ✅ **Package-based purchase system** - Users select packages instead of manual amounts
- ✅ **Automatic calculations** - Points, bonuses, and costs calculated from packages
- ✅ **Payment placeholders** - Ready for Stripe integration
- ⏳ **Stripe integration** - To be implemented

## Required Dependencies

```bash
npm install stripe
```

## Environment Variables

Add to your `.env` file:

```env
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key_here
```

## Implementation Steps

### 1. Current Endpoint: `/api/v1/points/purchase`

**Current Behavior (Development):**

- Accepts `packageId` and `paymentMethod`
- Simulates successful payment
- Immediately adds points to user account

**Future Behavior (With Stripe):**

- Creates Stripe PaymentIntent
- Returns `client_secret` to frontend
- Points are added only after payment confirmation

### 2. New Endpoint: `/api/v1/points/confirm-purchase`

**Purpose:** Confirm payment after Stripe processes it
**Input:** `paymentIntentId` from Stripe
**Process:**

1. Retrieve PaymentIntent from Stripe
2. Verify payment success and user ownership
3. Add points to user account
4. Return confirmation

## Stripe Integration Flow

### Frontend Flow

1. User selects package → Call `/api/v1/points/pricing`
2. User confirms purchase → Call `/api/v1/points/purchase`
3. Receive `client_secret` → Use Stripe.js to process payment
4. After payment success → Call `/api/v1/points/confirm-purchase`

### Backend Implementation

1. **Uncomment Stripe code** in `purchasePoints()` function
2. **Install stripe package**
3. **Set environment variables**
4. **Uncomment and activate** `confirmPurchase()` endpoint
5. **Test with Stripe test cards**

## Available Packages

- Package 1: 5 points = €5
- Package 2: 10 points = €10
- Package 3: 50 points = €50
- Package 4: 250 points = €250 (+5 bonus) ⭐
- Package 5: 500 points = €500 (+15 bonus)

## Security Notes

- PaymentIntent metadata includes user verification
- Payment confirmation validates user ownership
- All amounts converted to cents for Stripe
- Payment status verified before adding points

## Test Cards (Stripe Test Mode)

- Success: `4242424242424242`
- Declined: `4000000000000002`
- Requires SCA: `4000002500003155`

## Implementation Priority

1. 🔴 **High Priority**: Basic Stripe PaymentIntent creation
2. 🟡 **Medium Priority**: Payment confirmation endpoint
3. 🟢 **Low Priority**: Webhook handling for failed payments
4. 🟢 **Low Priority**: Payment history tracking

---

**Note:** The current system works perfectly for development and testing. Stripe integration can be added incrementally without breaking existing functionality.

Current Development Flow:
Frontend → Select Package → POST /purchase → Receive client_secret →
Stripe Payment → POST /confirm-purchase → Points Added After Payment

Future Stripe Flow:
Frontend → Select Package → POST /purchase → Receive client_secret →
Stripe Payment → POST /confirm-purchase → Points Added After Payment
