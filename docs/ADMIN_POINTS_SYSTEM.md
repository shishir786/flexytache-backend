# Admin Points Management System

## Overview

Admins can now dynamically manage points pricing, packages, and configurations through a comprehensive dashboard system, just like the one shown in your interface.

## Admin Features

### 🎛️ Conversion Rate Management

- **Dynamic Pricing**: Set cost per point (e.g., 1 point = €1)
- **Currency Support**: EUR, USD, GBP, CAD
- **Real-time Updates**: Changes apply immediately

### 📦 Point Pack Editor

- **Custom Packages**: Create unlimited point packages
- **Bonus Logic**: Apply percentage bonuses (+5%, +10%, +15%, +20%, +25%)
- **Popular Tags**: Mark packages as "popular" for frontend highlighting
- **Flexible Pricing**: Set custom cost for each package

### ⚙️ Manual Point Adjustments

- **Reason-based**: Select from predefined reasons (Referral, Bonus, Refund, etc.)
- **Add/Deduct**: Positive or negative point adjustments
- **User/Provider**: Support both user types
- **Audit Trail**: Track all manual adjustments

## API Endpoints

### Admin Configuration

```bash
GET  /points/admin/config     # Get current configuration
PUT  /points/admin/config     # Update configuration
POST /points/admin/adjust     # Manual point adjustment
GET  /points/admin/stats      # Points statistics
```

### Public/User Endpoints

```bash
GET  /points/pricing          # Get current pricing (uses admin config)
GET  /points/balance          # User's point balance
POST /points/purchase         # Purchase points (uses admin pricing)
```

## Configuration Example

### Update Points Configuration

```json
{
  "costPerPoint": 1.0,
  "currency": "EUR",
  "packages": [
    {
      "points": 5,
      "cost": 5,
      "bonusLogic": "No bonus",
      "popular": false
    },
    {
      "points": 100,
      "cost": 95,
      "bonusLogic": "+5% extra",
      "popular": false
    },
    {
      "points": 500,
      "cost": 450,
      "bonusLogic": "+10% extra",
      "popular": true
    }
  ],
  "allowManualAdjustments": true,
  "adjustmentReasons": ["Referral", "Bonus", "Refund", "Promotion"]
}
```

### Manual Point Adjustment

```json
{
  "userId": "user_id_here",
  "points": 100,
  "reason": "Referral",
  "userType": "user"
}
```

## Dashboard Features

### 📊 Real-time Statistics

- Total points in circulation
- User vs Provider point distribution
- Average points per user/provider
- Active user/provider counts

### 🔧 Configuration Management

- **Conversion Rate**: 1 Point = X Currency
- **Package Editor**: Add/remove/modify packages
- **Bonus Calculator**: Automatic bonus point calculation
- **Save Settings**: Apply changes instantly

### 🎯 Manual Adjustments

- **User Search**: Find users by ID
- **Point Amount**: Add (+) or deduct (-) points
- **Reason Selection**: Choose from dropdown
- **Apply Adjustment**: Instant point transfer

## Security Features

### 🔒 Admin-Only Access

- All admin endpoints require `role: "admin"`
- JWT authentication required
- Input validation and sanitization

### 📝 Audit Trail

- Track configuration changes
- Record who made changes
- Timestamp all modifications
- Manual adjustment logging

## Database Schema

### PointsConfig Model

```javascript
{
  costPerPoint: Number,        // Cost per point
  currency: String,            // EUR, USD, GBP, CAD
  packages: [{
    id: Number,                // Package ID
    points: Number,            // Points amount
    cost: Number,              // Package cost
    bonusLogic: String,        // Bonus percentage
    bonusPoints: Number,       // Calculated bonus
    popular: Boolean           // Featured package
  }],
  allowManualAdjustments: Boolean,
  adjustmentReasons: [String],
  lastUpdatedBy: ObjectId,     // Admin who made changes
  isActive: Boolean,           // Only one active config
  timestamps: true
}
```

## Usage Flow

### Admin Workflow

1. **Login as Admin** → Access admin endpoints
2. **View Current Config** → `GET /points/admin/config`
3. **Update Pricing** → Modify packages/rates
4. **Save Configuration** → `PUT /points/admin/config`
5. **Monitor Usage** → `GET /points/admin/stats`
6. **Manual Adjustments** → `POST /points/admin/adjust`

### User Experience

1. **Check Pricing** → `GET /points/pricing` (uses admin config)
2. **See Updated Packages** → Dynamic pricing from admin
3. **Purchase Points** → Uses current admin rates
4. **Receive Bonuses** → Automatic bonus calculation

## Benefits

### 🎯 For Admins

- **Complete Control**: Manage all pricing dynamically
- **Real-time Updates**: Changes apply immediately
- **Analytics**: Monitor points economy
- **Flexibility**: Adjust for promotions/events

### 👥 For Users

- **Transparent Pricing**: Always see current rates
- **Bonus Rewards**: Automatic bonus calculations
- **Fair System**: Admin-managed consistency
- **Up-to-date**: Always current pricing

This system gives you complete control over the points economy, just like the dashboard interface you showed! 🎛️
