# Simplified Payout System API Testing Guide (No Admin Verification)

## Base URL
```
http://localhost:2500/api/v1/payouts
```

## Authentication Headers
```json
{
  "Authorization": "Bearer YOUR_PROVIDER_JWT_TOKEN",
  "Content-Type": "application/json"
}
```

For Admin endpoints:
```json
{
  "Authorization": "Bearer YOUR_ADMIN_JWT_TOKEN",
  "Content-Type": "application/json"
}
```

---

## 🔐 PROVIDER PAYMENT ACCOUNT MANAGEMENT

### 1. Get All Payment Accounts
```http
GET /payment-accounts
```
**Headers:** Provider JWT required
**Response Example:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": [
    {
      "_id": "64f7b1234567890abcdef123",
      "accountType": "stripe",
      "verificationStatus": "verified",
      "isDefault": true,
      "isActive": true,
      "displayName": "Stripe Account (verified)",
      "isReadyForWithdrawal": true,
      "createdAt": "2024-10-13T10:00:00.000Z"
    }
  ]
}
```

### 2. Add New Payment Account (Auto-Verified)

#### Add Stripe Account
```http
POST /payment-accounts
```
**Body:**
```json
{
  "accountType": "stripe",
  "accountDetails": {
    "stripeAccountId": "acct_1234567890ABCDEF",
    "currency": "EUR",
    "country": "DE"
  },
  "setAsDefault": true
}
```

#### Add Bank Transfer Account
```http
POST /payment-accounts
```
**Body:**
```json
{
  "accountType": "bank_transfer",
  "accountDetails": {
    "bankName": "Deutsche Bank",
    "accountHolderName": "John Doe",
    "accountNumber": "1234567890",
    "iban": "DE89370400440532013000",
    "swiftCode": "DEUTDEFF",
    "currency": "EUR",
    "country": "DE"
  },
  "setAsDefault": false
}
```

#### Add PayPal Account
```http
POST /payment-accounts
```
**Body:**
```json
{
  "accountType": "paypal",
  "accountDetails": {
    "paypalEmail": "provider@example.com",
    "currency": "EUR",
    "country": "DE"
  },
  "setAsDefault": false
}
```

**Response (All Account Types):**
```json
{
  "success": true,
  "statusCode": 201,
  "data": {
    "_id": "64f7b1234567890abcdef123",
    "accountType": "stripe",
    "verificationStatus": "verified",
    "isDefault": true,
    "isActive": true,
    "displayName": "Stripe Account",
    "isReadyForWithdrawal": true,
    "createdAt": "2024-10-13T10:00:00.000Z"
  },
  "message": "Payment account added successfully and is ready for withdrawals."
}
```

### 3. Update Payment Account
```http
PATCH /payment-accounts/64f7b1234567890abcdef123
```
**Body:**
```json
{
  "accountDetails": {
    "bankName": "Commerzbank",
    "accountHolderName": "John Doe Updated"
  },
  "setAsDefault": true
}
```

### 4. Delete Payment Account
```http
DELETE /payment-accounts/64f7b1234567890abcdef123
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": null,
  "message": "Payment account deleted successfully"
}
```

### 5. Get Available Payment Methods for Withdrawal
```http
GET /available-methods
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "availableMethods": [
      {
        "accountId": "64f7b1234567890abcdef123",
        "accountType": "stripe",
        "displayName": "Stripe Account",
        "isDefault": true,
        "isReady": true
      },
      {
        "accountId": "64f7b1234567890abcdef124",
        "accountType": "bank_transfer",
        "displayName": "Deutsche Bank - ****7890",
        "isDefault": false,
        "isReady": true
      }
    ],
    "settings": {
      "minimumWithdrawalPoints": 30,
      "pointToEuroRate": 1.5,
      "supportedMethods": ["stripe", "bank_transfer", "paypal"]
    }
  }
}
```

---

## 💰 PROVIDER WITHDRAWAL MANAGEMENT

### 6. Request Withdrawal (Requires Payment Account)
```http
POST /request
```
**Body (with specific account):**
```json
{
  "requestedPoints": 100,
  "paymentMethod": "stripe",
  "paymentAccountId": "64f7b1234567890abcdef123"
}
```

**Body (using default account):**
```json
{
  "requestedPoints": 50,
  "paymentMethod": "bank_transfer"
}
```

**Success Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "data": {
    "_id": "64f7b1234567890abcdef125",
    "providerId": {
      "fullname": "John Doe",
      "email": "provider@example.com",
      "avatar": "avatar_url"
    },
    "requestedPoints": 100,
    "pointToEuroRate": 1.5,
    "amountInEuros": 150,
    "paymentMethod": "stripe",
    "paymentDetails": {
      "paymentAccountId": "64f7b1234567890abcdef123",
      "accountDisplayName": "Stripe Account"
    },
    "status": "pending",
    "requestDate": "2024-10-13T10:00:00.000Z"
  },
  "message": "Withdrawal request submitted successfully. You will be notified once it's processed."
}
```

**Error Response (No Payment Account):**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "No stripe payment account found. Please add and verify your payment account first."
}
```

### 7. Get My Withdrawal History
```http
GET /my-history?page=1&limit=10
```

### 8. Get Current Pending Withdrawal
```http
GET /pending
```

### 9. Cancel Pending Withdrawal
```http
DELETE /64f7b1234567890abcdef125/cancel
```

---

## 👨‍💼 ADMIN PAYOUT MANAGEMENT

### 10. Get All Withdrawal Requests (Admin)
```http
GET /admin/all?page=1&limit=20&status=pending
```

### 11. Get Payout Request Details (Admin)
```http
GET /admin/64f7b1234567890abcdef125
```

### 12. Approve Withdrawal (Admin)
```http
PATCH /admin/64f7b1234567890abcdef125/approve
```
**Body:**
```json
{
  "adminNotes": "Payment processed successfully via Stripe."
}
```

### 13. Reject Withdrawal (Admin)
```http
PATCH /admin/64f7b1234567890abcdef125/reject
```
**Body:**
```json
{
  "rejectionReason": "Invalid account details",
  "adminNotes": "Provider needs to update payment account information."
}
```

### 14. Get Payout Statistics (Admin)
```http
GET /admin/stats?period=30
```

---

## 🔧 ADMIN CONFIGURATION MANAGEMENT

### 15. Get Current Point Rate (Admin)
```http
GET /admin/point-rate
```

### 16. Update Point Rate (Admin)
```http
PATCH /admin/point-rate
```
**Body:**
```json
{
  "rate": 1.8
}
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "64f7b1234567890abcdef126",
    "settingKey": "point_to_euro_rate",
    "settingValue": 1.8,
    "lastUpdatedBy": {
      "fullname": "Admin User",
      "email": "admin@example.com"
    }
  },
  "message": "Point to euro rate updated to 1.8 successfully"
}
```

### 17. Get Payment Settings (Admin)
```http
GET /admin/settings
```

---

## 📊 ADMIN ANALYTICS

### 18. Get Monthly Withdrawal Analytics (Admin)
```http
GET /admin/analytics/monthly?year=2024
```

### 19. Get Yearly Withdrawal Summary (Admin)
```http
GET /admin/analytics/yearly?startYear=2020&endYear=2024
```

---

## 🧪 SIMPLIFIED TESTING SEQUENCE

### For Providers:
1. **Add payment account** (POST /payment-accounts) - **Auto-verified!**
2. **Check available methods** (GET /available-methods)
3. **Request withdrawal immediately** (POST /request)
4. **Monitor status** (GET /pending, GET /my-history)

### For Admins:
1. **Check withdrawal requests** (GET /admin/all)
2. **Approve/reject withdrawals** (PATCH /admin/:id/approve or /reject)
3. **Configure point rates** (PATCH /admin/point-rate)
4. **View analytics** (GET /admin/analytics/monthly)

---

## ⚡ KEY CHANGES

### ✅ **What's Different Now:**
- **No Admin Verification Required** - Payment accounts are automatically verified
- **Instant Withdrawal Capability** - Add account and withdraw immediately
- **Simplified Flow** - Only 2 steps: Add account → Request withdrawal
- **Removed Admin Verification Routes** - No more pending accounts or verification endpoints

### 🚀 **Quick Test Flow:**
```bash
# 1. Add Stripe account (auto-verified)
POST /payment-accounts
{
  "accountType": "stripe",
  "accountDetails": { "stripeAccountId": "acct_123" }
}

# 2. Request withdrawal immediately
POST /request
{
  "requestedPoints": 100,
  "paymentMethod": "stripe"
}
```

### ⚠️ **Error Scenarios:**
- **No Payment Account**: "No stripe payment account found. Please add your payment account first."
- **Incomplete Account**: "Your stripe account is not complete. Please check your account details."
- **Insufficient Points**: "Insufficient points. You have 20 points, requested 100 points"
- **Pending Request**: "You already have a pending withdrawal request."

---

## 📝 **Notes:**
- Payment accounts are **automatically verified** when added
- **No waiting period** - withdraw immediately after adding account
- **Minimum withdrawal**: 30 points (configurable by admin)
- **Point rate**: Configurable by admin (default: 1 point = 1 EUR)
- All accounts are **immediately ready** for withdrawals
