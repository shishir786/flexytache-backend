# Complete Payout System API Testing Guide

## 🔄 **CORRECT WORKFLOW:**
1. **Provider adds payment account** → Auto-verified instantly
2. **Provider requests withdrawal** → Status: "pending"
3. **Admin reviews all pending requests** → Approve/Reject
4. **Admin approves** → Transfer completes + notifications sent

---

## Base URL
```
http://localhost:2500/api/v1/payouts
```

---

## 🏦 **STEP 1: PROVIDER ADDS PAYMENT ACCOUNT (Auto-Verified)**

### Add Stripe Account
```http
POST /payment-accounts
Authorization: Bearer PROVIDER_JWT_TOKEN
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

### Add Bank Transfer Account
```http
POST /payment-accounts
Authorization: Bearer PROVIDER_JWT_TOKEN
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
  }
}
```

**Response (Account Auto-Verified):**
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

---

## 💰 **STEP 2: PROVIDER REQUESTS WITHDRAWAL (PENDING STATUS)**

### Request Withdrawal
```http
POST /request
Authorization: Bearer PROVIDER_JWT_TOKEN
```
**Body:**
```json
{
  "requestedPoints": 100,
  "paymentMethod": "stripe",
  "paymentAccountId": "64f7b1234567890abcdef123"
}
```

**Response (Request Created - PENDING):**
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

**⚠️ Important Notes:**
- Points are **immediately deducted** from provider's balance
- Status is **"pending"** - waiting for admin approval
- Provider receives notification when admin processes request

---

## 👨‍💼 **STEP 3: ADMIN REVIEWS ALL PENDING REQUESTS**

### Get All Pending Withdrawal Requests
```http
GET /admin/all?status=pending&page=1&limit=20
Authorization: Bearer ADMIN_JWT_TOKEN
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
        "providerId": {
          "_id": "64f7b1234567890abcdef120",
          "fullname": "John Doe",
          "email": "provider@example.com",
          "avatar": "avatar_url"
        },
        "requestedPoints": 100,
        "pointToEuroRate": 1.5,
        "amountInEuros": 150,
        "paymentMethod": "stripe",
        "paymentDetails": {
          "accountDisplayName": "Stripe Account",
          "stripeAccountId": "acct_1234567890ABCDEF"
        },
        "status": "pending",
        "requestDate": "2024-10-13T10:00:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalRequests": 1,
      "limit": 20
    }
  }
}
```

### Get Specific Request Details
```http
GET /admin/64f7b1234567890abcdef125
Authorization: Bearer ADMIN_JWT_TOKEN
```

---

## ✅ **STEP 4A: ADMIN APPROVES REQUEST**

### Approve Withdrawal
```http
PATCH /admin/64f7b1234567890abcdef125/approve
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Body:**
```json
{
  "adminNotes": "Payment processed successfully via Stripe. Transaction completed."
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "64f7b1234567890abcdef125",
    "status": "completed",
    "processedDate": "2024-10-13T11:30:00.000Z",
    "processedBy": "64f7b1234567890abcdef100",
    "adminNotes": "Payment processed successfully via Stripe. Transaction completed.",
    "transactionReference": "TXN_674B1234567890",
    "requestedPoints": 100,
    "amountInEuros": 150,
    "paymentMethod": "stripe"
  },
  "message": "Withdrawal request approved and processed successfully"
}
```

**📱 Notifications Sent:**
- **Admin gets notification** when provider requests withdrawal
- **Provider gets notification** when admin approves/rejects
- **Transaction reference** generated for tracking

---

## ❌ **STEP 4B: ADMIN REJECTS REQUEST**

### Reject Withdrawal
```http
PATCH /admin/64f7b1234567890abcdef125/reject
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Body:**
```json
{
  "rejectionReason": "Incomplete bank account information",
  "adminNotes": "Provider needs to update IBAN details"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "64f7b1234567890abcdef125",
    "status": "rejected",
    "processedDate": "2024-10-13T11:30:00.000Z",
    "processedBy": "64f7b1234567890abcdef100",
    "rejectionReason": "Incomplete bank account information",
    "adminNotes": "Provider needs to update IBAN details",
    "requestedPoints": 100
  },
  "message": "Withdrawal request rejected. Points have been refunded to provider."
}
```

**📱 Provider Receives:**
- Rejection notification with reason
- **Points automatically refunded** to balance
- Can fix account and request again

---

## 📊 **PROVIDER TRACKING**

### Check Current Pending Request
```http
GET /pending
Authorization: Bearer PROVIDER_JWT_TOKEN
```

### View Withdrawal History
```http
GET /my-history?page=1&limit=10
Authorization: Bearer PROVIDER_JWT_TOKEN
```

### Cancel Pending Request (Before Admin Processes)
```http
DELETE /64f7b1234567890abcdef125/cancel
Authorization: Bearer PROVIDER_JWT_TOKEN
```

---

## 🔧 **ADMIN CONFIGURATION**

### Update Point Rate
```http
PATCH /admin/point-rate
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Body:**
```json
{
  "rate": 1.8
}
```

### Get Statistics
```http
GET /admin/stats?period=30
Authorization: Bearer ADMIN_JWT_TOKEN
```

---

## 📋 **COMPLETE TEST SEQUENCE**

### Test Flow:
```bash
# 1. Provider adds account (auto-verified)
POST /payment-accounts
→ Status: "verified" (instant)

# 2. Provider requests withdrawal
POST /request
→ Status: "pending" (awaits admin)
→ Points deducted from provider
→ Admin gets notification

# 3. Admin reviews
GET /admin/all?status=pending
→ See all pending requests

# 4. Admin approves
PATCH /admin/:id/approve
→ Status: "completed"
→ Provider gets notification
→ Transaction reference generated

# Alternative: Admin rejects
PATCH /admin/:id/reject
→ Status: "rejected"
→ Points refunded to provider
→ Provider gets notification with reason
```

---

## ⚡ **KEY FEATURES**

### ✅ **What Works:**
- **Auto-verified accounts** - No delay for account setup
- **Admin approval required** - For actual withdrawals
- **Point management** - Deducted on request, refunded on rejection
- **Notifications** - Real-time updates for both sides
- **Transaction tracking** - Reference numbers for completed transfers
- **Configurable rates** - Admin can adjust point-to-euro conversion

### 🚨 **Error Handling:**
- Insufficient points
- No payment account
- Pending request already exists
- Invalid payment method
- Account not ready for withdrawal

---

## 🎯 **SUMMARY:**

The system is working **perfectly** as you described:

1. **Payment accounts** = Auto-verified (no admin delay)
2. **Withdrawal requests** = Require admin approval (proper control)
3. **Admin workflow** = Review → Approve/Reject → Notifications
4. **Point management** = Hold on request → Release on approval/rejection

This gives you the **best of both worlds**:
- **Fast account setup** (no waiting for account verification)
- **Controlled payouts** (admin must approve actual money transfers)
