# Payout System API Testing Guide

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
      "createdAt": "2024-10-13T10:00:00.000Z",
      "stripeStatus": "verified"
    }
  ]
}
```

### 2. Add New Payment Account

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
    "stripeConnectStatus": "pending",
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
    "routingNumber": "123456789",
    "accountType": "checking",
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
    "paypalAccountId": "PAYPAL123456789",
    "currency": "EUR",
    "country": "DE"
  },
  "setAsDefault": false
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
    "accountHolderName": "John Doe Updated",
    "iban": "DE89370400440532013001"
  },
  "setAsDefault": true
}
```

### 4. Delete Payment Account
```http
DELETE /payment-accounts/64f7b1234567890abcdef123
```
**Headers:** Provider JWT required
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
        "displayName": "Stripe Account (verified)",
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

### 6. Request Withdrawal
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

**Response:**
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
      "accountDisplayName": "Stripe Account (verified)"
    },
    "status": "pending",
    "requestDate": "2024-10-13T10:00:00.000Z"
  },
  "message": "Withdrawal request submitted successfully. You will be notified once it's processed."
}
```

### 7. Get My Withdrawal History
```http
GET /my-history?page=1&limit=10
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "payouts": [
      {
        "_id": "64f7b1234567890abcdef125",
        "requestedPoints": 100,
        "amountInEuros": 150,
        "status": "completed",
        "requestDate": "2024-10-13T10:00:00.000Z",
        "processedDate": "2024-10-13T11:00:00.000Z",
        "processedBy": {
          "fullname": "Admin User",
          "email": "admin@example.com"
        }
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalRequests": 1,
      "hasNext": false,
      "hasPrev": false
    }
  }
}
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

## 👨‍💼 ADMIN PAYMENT ACCOUNT MANAGEMENT

### 10. Get Pending Payment Accounts (Admin)
```http
GET /admin/payment-accounts/pending?page=1&limit=20&accountType=stripe
```
**Headers:** Admin JWT required
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "accounts": [
      {
        "_id": "64f7b1234567890abcdef123",
        "providerId": {
          "fullname": "John Doe",
          "email": "provider@example.com",
          "avatar": "avatar_url"
        },
        "accountType": "stripe",
        "verificationStatus": "pending",
        "accountDetails": {
          "stripeAccountId": "acct_1234567890ABCDEF",
          "currency": "EUR",
          "country": "DE"
        },
        "createdAt": "2024-10-13T10:00:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalAccounts": 1,
      "hasNext": false,
      "hasPrev": false
    }
  }
}
```

### 11. Verify Payment Account (Admin)
```http
PATCH /admin/payment-accounts/64f7b1234567890abcdef123/verify
```
**Body (Approve):**
```json
{
  "status": "verified"
}
```

**Body (Reject):**
```json
{
  "status": "rejected",
  "rejectionReason": "Invalid bank account details. IBAN format is incorrect."
}
```

---

## 🔧 ADMIN CONFIGURATION MANAGEMENT

### 12. Get Current Point Rate (Admin)
```http
GET /admin/point-rate
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "currentRate": 1.5,
    "setting": {
      "_id": "64f7b1234567890abcdef126",
      "settingKey": "point_to_euro_rate",
      "settingValue": 1.5,
      "lastUpdatedBy": {
        "fullname": "Admin User",
        "email": "admin@example.com"
      },
      "updatedAt": "2024-10-13T10:00:00.000Z"
    },
    "metadata": {
      "description": "1 point = X euros",
      "minValue": 0.01,
      "maxValue": 100,
      "step": 0.01
    }
  }
}
```

### 13. Update Point Rate (Admin)
```http
PATCH /admin/point-rate
```
**Body:**
```json
{
  "rate": 1.8
}
```

### 14. Get Payment Settings (Admin)
```http
GET /admin/settings
```

---

## 📊 ADMIN ANALYTICS

### 15. Get Monthly Withdrawal Analytics (Admin)
```http
GET /admin/analytics/monthly?year=2024
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "year": 2024,
    "monthlyData": [
      {
        "month": 1,
        "monthName": "January",
        "totalRequests": 15,
        "totalPoints": 1500,
        "totalAmount": 2250,
        "byStatus": {
          "pending": { "count": 2, "totalPoints": 200, "totalAmount": 300 },
          "completed": { "count": 10, "totalPoints": 1000, "totalAmount": 1500 },
          "rejected": { "count": 3, "totalPoints": 300, "totalAmount": 450 }
        }
      }
    ],
    "yearTotals": {
      "totalRequests": 180,
      "totalPoints": 18000,
      "totalAmount": 27000
    },
    "metadata": {
      "currentPointToEuroRate": 1.5,
      "dataGenerated": "2024-10-13T10:00:00.000Z",
      "currency": "EUR"
    }
  }
}
```

### 16. Get Yearly Withdrawal Summary (Admin)
```http
GET /admin/analytics/yearly?startYear=2020&endYear=2024
```

---

## 📈 ADMIN PAYOUT MANAGEMENT

### 17. Get All Withdrawal Requests (Admin)
```http
GET /admin/all?page=1&limit=20&status=pending&startDate=2024-01-01&endDate=2024-12-31
```

### 18. Get Payout Request Details (Admin)
```http
GET /admin/64f7b1234567890abcdef125
```

### 19. Approve Withdrawal (Admin)
```http
PATCH /admin/64f7b1234567890abcdef125/approve
```
**Body:**
```json
{
  "adminNotes": "Account verified and payment processed successfully via Stripe."
}
```

### 20. Reject Withdrawal (Admin)
```http
PATCH /admin/64f7b1234567890abcdef125/reject
```
**Body:**
```json
{
  "rejectionReason": "Insufficient verification documents",
  "adminNotes": "Provider needs to submit additional KYC documents before withdrawal can be processed."
}
```

### 21. Get Payout Statistics (Admin)
```http
GET /admin/stats?period=30
```

---

## 🧪 TESTING SEQUENCE

### For Providers:
1. **First, add a payment account** (POST /payment-accounts)
2. **Wait for admin verification**
3. **Check available methods** (GET /available-methods)
4. **Request withdrawal** (POST /request)
5. **Monitor status** (GET /pending, GET /my-history)

### For Admins:
1. **Check pending accounts** (GET /admin/payment-accounts/pending)
2. **Verify accounts** (PATCH /admin/payment-accounts/:id/verify)
3. **Check withdrawal requests** (GET /admin/all)
4. **Approve/reject withdrawals** (PATCH /admin/:id/approve or /reject)
5. **View analytics** (GET /admin/analytics/monthly)

---

## ⚠️ Error Responses

### Common Error Examples:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "No stripe payment account found. Please add and verify your payment account first."
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Your bank_transfer account is not verified yet. Please complete account verification first."
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Minimum withdrawal amount is 30 points"
}
```

---

## 📝 Notes:
- Replace `64f7b1234567890abcdef123` with actual MongoDB ObjectIds
- Ensure you have valid JWT tokens for authentication
- Point rates are configurable by admin (default: 1 point = 1 EUR)
- Minimum withdrawal is 30 points (configurable)
- All payment accounts require admin verification before use
