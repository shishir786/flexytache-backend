# Complete Payout System APIs

## Base URL: `http://localhost:2500/api/v1/payouts`

---

## 🏦 **PROVIDER PAYMENT ACCOUNT MANAGEMENT**

### 1. Get All Payment Accounts
```http
GET /payment-accounts
Authorization: Bearer PROVIDER_JWT_TOKEN
```
**Response:**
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
      "displayName": "Stripe Account",
      "isReadyForWithdrawal": true,
      "createdAt": "2024-10-13T10:00:00.000Z"
    }
  ]
}
```

### 2. Add New Payment Account
```http
POST /payment-accounts
Authorization: Bearer PROVIDER_JWT_TOKEN
Content-Type: application/json
```

#### Stripe Account Body:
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

#### Bank Transfer Account Body:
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

#### PayPal Account Body:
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

**Response:**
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
Authorization: Bearer PROVIDER_JWT_TOKEN
Content-Type: application/json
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
Authorization: Bearer PROVIDER_JWT_TOKEN
```

### 5. Get Available Payment Methods
```http
GET /available-methods
Authorization: Bearer PROVIDER_JWT_TOKEN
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

## 💰 **PROVIDER WITHDRAWAL MANAGEMENT**

### 6. Request Withdrawal (🔔 Admin Gets Notification)
```http
POST /
Authorization: Bearer PROVIDER_JWT_TOKEN
Content-Type: application/json
```

#### Body with Specific Account:
```json
{
  "requestedPoints": 100,
  "paymentMethod": "stripe",
  "paymentAccountId": "64f7b1234567890abcdef123"
}
```

#### Body with Default Account:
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

**🔔 Admin Notification Sent:**
```json
{
  "type": "withdrawal_request",
  "title": "New Withdrawal Request",
  "message": "John Doe has requested a withdrawal of 100 points (€150.00) via Stripe Account",
  "priority": "high",
  "relatedData": {
    "payoutId": "64f7b1234567890abcdef125",
    "providerId": "64f7b1234567890abcdef120",
    "providerName": "John Doe",
    "requestedPoints": 100,
    "amountInEuros": 150,
    "paymentMethod": "stripe",
    "paymentAccountId": "64f7b1234567890abcdef123"
  }
}
```

### 7. Get My Withdrawal History
```http
GET /my-history?page=1&limit=10
Authorization: Bearer PROVIDER_JWT_TOKEN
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
        "paymentMethod": "stripe",
        "status": "completed",
        "requestDate": "2024-10-13T10:00:00.000Z",
        "processedDate": "2024-10-13T11:30:00.000Z",
        "transactionReference": "TXN_674B1234567890"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalPayouts": 1,
      "limit": 10
    }
  }
}
```

### 8. Get Current Pending Withdrawal
```http
GET /pending
Authorization: Bearer PROVIDER_JWT_TOKEN
```

### 9. Cancel Pending Withdrawal
```http
DELETE /64f7b1234567890abcdef125/cancel
Authorization: Bearer PROVIDER_JWT_TOKEN
```
**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "64f7b1234567890abcdef125",
    "status": "cancelled",
    "processedDate": "2024-10-13T12:00:00.000Z"
  },
  "message": "Withdrawal request cancelled successfully. Points have been refunded."
}
```

---

## 👨‍💼 **ADMIN PAYOUT MANAGEMENT**

### 10. Get All Withdrawal Requests
```http
GET /admin/all?page=1&limit=20&status=pending
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)
- `status` (optional): pending, approved, rejected, completed, cancelled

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
        "requestDate": "2024-10-13T10:00:00.000Z",
        "providerPointsAtRequest": 200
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

### 11. Get Payout Request Details
```http
GET /admin/64f7b1234567890abcdef125
Authorization: Bearer ADMIN_JWT_TOKEN
```

### 12. Approve Withdrawal (🔔 Provider Gets Notification)
```http
PATCH /admin/64f7b1234567890abcdef125/approve
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json
```
**Body:**
```json
{
  "adminNotes": "Payment processed successfully via Stripe. Transaction ID: pi_1234567890"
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
    "adminNotes": "Payment processed successfully via Stripe. Transaction ID: pi_1234567890",
    "transactionReference": "TXN_674B1234567890",
    "requestedPoints": 100,
    "amountInEuros": 150,
    "paymentMethod": "stripe"
  },
  "message": "Withdrawal request approved and processed successfully"
}
```

**🔔 Provider Notification Sent:**
```json
{
  "type": "withdrawal_approved",
  "title": "Withdrawal Approved",
  "message": "Your withdrawal request of 100 points has been approved and processed.",
  "priority": "high",
  "relatedData": {
    "payoutId": "64f7b1234567890abcdef125",
    "transactionReference": "TXN_674B1234567890",
    "amountInEuros": 150
  }
}
```

### 13. Reject Withdrawal (🔔 Provider Gets Notification)
```http
PATCH /admin/64f7b1234567890abcdef125/reject
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json
```
**Body:**
```json
{
  "rejectionReason": "Invalid account details provided",
  "adminNotes": "Provider needs to update IBAN information. Current IBAN format is incorrect."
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
    "rejectionReason": "Invalid account details provided",
    "adminNotes": "Provider needs to update IBAN information. Current IBAN format is incorrect.",
    "requestedPoints": 100
  },
  "message": "Withdrawal request rejected. Points have been refunded to provider."
}
```

**🔔 Provider Notification Sent:**
```json
{
  "type": "withdrawal_rejected",
  "title": "Withdrawal Rejected",
  "message": "Your withdrawal request of 100 points has been rejected. Reason: Invalid account details provided",
  "priority": "high",
  "relatedData": {
    "payoutId": "64f7b1234567890abcdef125",
    "rejectionReason": "Invalid account details provided",
    "refundedPoints": 100
  }
}
```

### 14. Get Payout Statistics
```http
GET /admin/stats?period=30
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Query Parameters:**
- `period` (optional): Number of days (default: 30)

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "period": "Last 30 days",
    "totalRequests": 15,
    "totalAmountInEuros": 2250,
    "totalPointsRequested": 1500,
    "averageRequestAmount": 150,
    "statusBreakdown": {
      "pending": 3,
      "approved": 10,
      "rejected": 2,
      "completed": 10,
      "cancelled": 0
    },
    "paymentMethodBreakdown": {
      "stripe": 8,
      "bank_transfer": 5,
      "paypal": 2
    }
  }
}
```

---

## 🔧 **ADMIN CONFIGURATION MANAGEMENT**

### 15. Get Current Point Rate
```http
GET /admin/point-rate
Authorization: Bearer ADMIN_JWT_TOKEN
```

### 16. Update Point Rate
```http
PATCH /admin/point-rate
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json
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
    },
    "updatedAt": "2024-10-13T12:00:00.000Z"
  },
  "message": "Point to euro rate updated to 1.8 successfully"
}
```

### 17. Get Payment Settings
```http
GET /admin/settings
Authorization: Bearer ADMIN_JWT_TOKEN
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "pointToEuroRate": 1.5,
    "minimumWithdrawalPoints": 30,
    "supportedPaymentMethods": ["stripe", "bank_transfer", "paypal"],
    "autoApprovalEnabled": false,
    "maxPendingRequests": 1
  }
}
```

---

## 📊 **ADMIN ANALYTICS**

### 18. Get Monthly Withdrawal Analytics
```http
GET /admin/analytics/monthly?year=2024
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Query Parameters:**
- `year` (optional): Year (default: current year)

### 19. Get Yearly Withdrawal Summary
```http
GET /admin/analytics/yearly?startYear=2020&endYear=2024
Authorization: Bearer ADMIN_JWT_TOKEN
```
**Query Parameters:**
- `startYear` (optional): Start year (default: current year - 5)
- `endYear` (optional): End year (default: current year)

---

## 🔔 **NOTIFICATION FLOW**

### When Provider Requests Withdrawal:
1. **Provider submits request** → POST `/request`
2. **Points deducted immediately** from provider balance
3. **Admin notification sent**:
   - Title: "New Withdrawal Request"
   - Message: "John Doe has requested a withdrawal of 100 points (€150.00) via Stripe Account"
   - Priority: "high"

### When Admin Approves:
1. **Admin approves** → PATCH `/admin/:id/approve`
2. **Status changed to "completed"**
3. **Transaction reference generated**
4. **Provider notification sent**:
   - Title: "Withdrawal Approved"
   - Message: "Your withdrawal request has been approved and processed"

### When Admin Rejects:
1. **Admin rejects** → PATCH `/admin/:id/reject`
2. **Points refunded** to provider balance
3. **Provider notification sent**:
   - Title: "Withdrawal Rejected"
   - Message: Includes rejection reason

---

## ⚠️ **Error Responses**

### Common Errors:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Insufficient points. You have 20 points, requested 100 points"
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "You already have a pending withdrawal request. Please wait for it to be processed."
}
```

```json
{
  "success": false,
  "statusCode": 400,
  "message": "No stripe payment account found. Please add and verify your payment account first."
}
```

---

## 🎯 **KEY FEATURES**

✅ **Admin notifications** when providers request withdrawals
✅ **Provider notifications** when admins approve/reject
✅ **Point management** - deducted on request, refunded on rejection
✅ **Transaction tracking** with reference numbers
✅ **Configurable point rates** by admin
✅ **Multiple payment methods** - Stripe, Bank Transfer, PayPal
✅ **Auto-verified accounts** - instant setup
✅ **Admin approval required** for withdrawals
