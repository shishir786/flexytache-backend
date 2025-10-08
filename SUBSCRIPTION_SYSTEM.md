# Subscription System Documentation

## Overview

The subscription system allows users and providers to upgrade to premium memberships with the following features:

### Pricing

- **Users**: €9.99/month (configurable by admin)
- **Providers**: €5.00/month (configurable by admin)
- **Duration**: 30 days from subscription start date

### Premium Benefits

#### For Users

- Premium Badge (visible to providers)
- Priority Support
- Advanced Filters
- Unlimited Bookings

#### For Providers

- Reduced Commission (13% vs 15%)
- Unlimited Services
- Priority Listing in search results
- Advanced Analytics
- Premium Badge (visible to users)

## API Endpoints

### Public Endpoints

#### Get Subscription Pricing

```
GET /api/v1/subscriptions/pricing
```

Returns current pricing for both user and provider subscriptions.

### User Endpoints (Authenticated)

#### Subscribe to Premium

```
POST /api/v1/subscriptions/subscribe
Content-Type: application/json

{
  "paymentMethod": "stripe",
  "paymentReference": "payment_reference_from_payment_gateway"
}
```

#### Get My Subscription

```
GET /api/v1/subscriptions/my-subscription
```

#### Get Subscription History

```
GET /api/v1/subscriptions/history?page=1&limit=10
```

#### Check Premium Status

```
GET /api/v1/subscriptions/status
```

#### Cancel Subscription

```
PATCH /api/v1/subscriptions/cancel
Content-Type: application/json

{
  "reason": "Optional cancellation reason"
}
```

#### Renew Subscription

```
PATCH /api/v1/subscriptions/renew
Content-Type: application/json

{
  "paymentReference": "new_payment_reference"
}
```

#### Get Subscription Statistics

```
GET /api/v1/subscriptions/stats
```

### Admin Endpoints

#### Get All Subscription Configurations

```
GET /api/v1/admin/subscriptions/configs
```

#### Update Subscription Configuration

```
PATCH /api/v1/admin/subscriptions/configs/{userType}
Content-Type: application/json

{
  "monthlyPrice": 12.99,
  "currency": "EUR",
  "durationDays": 30,
  "features": [
    {
      "name": "Feature Name",
      "description": "Feature Description"
    }
  ],
  "isActive": true
}
```

#### Initialize Default Configurations

```
POST /api/v1/admin/subscriptions/configs/initialize
```

#### Get All Subscriptions

```
GET /api/v1/admin/subscriptions/all?page=1&limit=10&status=active&userType=user&search=email@example.com
```

#### Get Subscription Statistics

```
GET /api/v1/admin/subscriptions/statistics?startDate=2024-01-01&endDate=2024-12-31&userType=user
```

#### Get Revenue Analytics

```
GET /api/v1/admin/subscriptions/analytics/revenue?period=monthly&year=2024
```

#### Get Subscription by ID

```
GET /api/v1/admin/subscriptions/{subscriptionId}
```

#### Cancel Subscription (Admin)

```
PATCH /api/v1/admin/subscriptions/{subscriptionId}/cancel
Content-Type: application/json

{
  "reason": "Admin cancellation reason",
  "adminNotes": "Internal notes"
}
```

## Database Models

### SubscriptionConfig

Stores pricing and configuration that admin can manage:

- `userType`: "user" or "provider"
- `monthlyPrice`: Subscription price
- `currency`: Currency code (EUR, USD, GBP)
- `durationDays`: Subscription duration (default: 30)
- `features`: Array of premium features
- `isActive`: Whether this configuration is active

### Subscription

Individual subscription records:

- `user`: Reference to User or Provider
- `userModel`: "User" or "Provider"
- `userType`: "user" or "provider"
- `startDate`: Subscription start date
- `endDate`: Subscription end date
- `status`: "active", "expired", "cancelled", "pending"
- `amount`: Subscription amount paid
- `paymentMethod`: Payment method used
- `paymentReference`: External payment reference
- `configSnapshot`: Snapshot of configuration at time of subscription

### User/Provider Model Updates

Added fields to baseUser schema:

- `premiumMembershipExpiry`: Date when premium membership expires
- `currentSubscription`: Reference to current active subscription

## Middleware

### Premium Membership Middleware

#### requirePremiumMembership

Blocks access if user doesn't have active premium membership.

```javascript
import { requirePremiumMembership } from "../middlewares/premiumMembership.middleware.js";

router
  .route("/premium-feature")
  .get(verifyJWT, requirePremiumMembership, controller);
```

#### checkPremiumMembership

Adds premium status to request without blocking access.

```javascript
import { checkPremiumMembership } from "../middlewares/premiumMembership.middleware.js";

router.route("/feature").get(verifyJWT, checkPremiumMembership, controller);
// Access req.premiumStatus in controller
```

#### warnPremiumFeature

Adds warning headers for premium features.

```javascript
import { warnPremiumFeature } from "../middlewares/premiumMembership.middleware.js";

router
  .route("/feature")
  .get(verifyJWT, warnPremiumFeature("Advanced Analytics"), controller);
```

#### requireProviderPremium / requireUserPremium

Role-specific premium membership requirements.

## Background Jobs

The system includes automated background jobs that run on schedule:

### Expiration Check (Every Hour)

- Finds expired subscriptions
- Updates subscription status to "expired"
- Deactivates premium membership for affected users

### Warning Notifications (Daily at 9 AM)

- Finds subscriptions expiring in 3 days
- Finds subscriptions expiring in 1 day
- Sends email notifications (when email service is implemented)

### Daily Reports (Daily at Midnight)

- Generates subscription statistics
- Calculates revenue metrics
- Logs daily subscription activity

### Manual Operations

```javascript
import { checkSubscriptionsNow } from "../subscriptions/subscriptionScheduler.js";

// Run all checks immediately
await checkSubscriptionsNow();
```

## Usage Examples

### Example: Protecting a Provider Feature

```javascript
// In provider routes
import { requireProviderPremium } from "../middlewares/premiumMembership.middleware.js";

// Only premium providers can create unlimited services
router
  .route("/services/create")
  .post(verifyJWT, requireProviderPremium, createService);
```

### Example: Different Access Levels

```javascript
// In service controller
import { checkUserPremiumStatus } from "../middlewares/premiumMembership.middleware.js";

const getServices = async (req, res) => {
  const userId = req.user._id;
  const userType = req.user.role;

  const premiumStatus = await checkUserPremiumStatus(userId, userType);

  // Different service limits based on membership
  const limit = premiumStatus.isActive ? 50 : 10;

  const services = await Service.find().limit(limit);

  res.json({
    services,
    premiumStatus,
    hasMoreFeatures: !premiumStatus.isActive,
  });
};
```

### Example: Commission Calculation for Providers

```javascript
// In booking controller
const calculateCommission = (amount, provider) => {
  const premiumStatus = provider.checkPremiumMembershipStatus();
  const commissionRate = premiumStatus ? 0.13 : 0.15; // 13% vs 15%
  return amount * commissionRate;
};
```

## Error Codes

- `400`: Bad request (invalid user type, already has subscription)
- `401`: Authentication required
- `403`: Premium membership required / Access denied
- `404`: Subscription/User not found
- `500`: Server error

## Testing

### Test Subscription Flow

1. Get pricing: `GET /api/v1/subscriptions/pricing`
2. Subscribe: `POST /api/v1/subscriptions/subscribe`
3. Check status: `GET /api/v1/subscriptions/status`
4. Test premium features with middleware
5. Wait for expiration or cancel: `PATCH /api/v1/subscriptions/cancel`

### Admin Testing

1. Initialize configs: `POST /api/v1/admin/subscriptions/configs/initialize`
2. Update pricing: `PATCH /api/v1/admin/subscriptions/configs/user`
3. View statistics: `GET /api/v1/admin/subscriptions/statistics`
4. Manage subscriptions: `GET /api/v1/admin/subscriptions/all`

## Configuration

### Environment Variables

No additional environment variables required. Uses existing database connection and JWT configuration.

### Startup

The system automatically:

1. Initializes default pricing configurations
2. Starts background job scheduler
3. Begins monitoring subscription expirations

### Customization

- Modify pricing in `SubscriptionConfig.initializeDefaultPricing()`
- Adjust cron schedules in `subscriptionScheduler.js`
- Add new premium features by updating configuration features array
- Extend payment methods in subscription model enum
