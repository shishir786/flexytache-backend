# Frontend Stripe Integration Flow Documentation

## Overview

This document outlines the complete API flow for integrating Stripe payment processing on the frontend when an admin approves a provider withdrawal request.

## Base URL

```
http://localhost:2500/api/v1/payouts
```

---

## 🔄 **Complete Integration Flow**

### **Phase 1: Provider Requests Withdrawal**

_This happens before admin approval - just for context_

```http
POST /api/v1/payouts/request
Authorization: Bearer PROVIDER_JWT_TOKEN
Content-Type: application/json

{
  "requestedPoints": 100,
  "paymentMethod": "stripe",
  "paymentAccountId": "64f7b1234567890abcdef123"
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 201,
  "data": {
    "_id": "68ec20bfc695fa7c82804ae1",
    "status": "pending",
    "requestedPoints": 100,
    "amountInEuros": 150,
    "paymentMethod": "stripe"
  },
  "message": "Withdrawal request submitted successfully."
}
```

---

## 🎯 **Phase 2: Admin Approval Process (Frontend Integration)**

### **Step 1: Admin Approves Withdrawal**

**Endpoint:** `PATCH /admin/:payoutId/approve`

```http
PATCH /api/v1/payouts/admin/68ec20bfc695fa7c82804ae1/approve
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json

{
  "adminNotes": "Processing payment via Stripe"
}
```

**✅ Success Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "payout": {
      "_id": "68ec20bfc695fa7c82804ae1",
      "providerId": {
        "_id": "64f7b1234567890abcdef120",
        "fullname": "John Doe",
        "email": "provider@example.com"
      },
      "requestedPoints": 100,
      "pointToEuroRate": 1.5,
      "amountInEuros": 150,
      "paymentMethod": "stripe",
      "status": "approved",
      "transactionReference": "TXN_674B1234567890",
      "processedDate": "2024-10-13T11:30:00.000Z",
      "adminNotes": "Processing payment via Stripe"
    },
    "stripePaymentIntent": {
      "amount": 15000,
      "currency": "eur",
      "paymentMethodTypes": ["card"],
      "metadata": {
        "payoutId": "68ec20bfc695fa7c82804ae1",
        "providerId": "64f7b1234567890abcdef120",
        "transactionReference": "TXN_674B1234567890"
      }
    },
    "paymentAccount": {
      "type": "stripe",
      "displayName": "Provider's Stripe Account",
      "currency": "EUR"
    }
  },
  "message": "Withdrawal request approved. Ready for payment processing via frontend."
}
```

**❌ Error Responses:**

```json
// Payout not found
{
  "success": false,
  "statusCode": 404,
  "message": "Pending payout request not found"
}

// Admin authentication failed
{
  "success": false,
  "statusCode": 401,
  "message": "Admin authentication failed - req.admin is null"
}
```

---

### **Step 2A: Payment Success - Complete Payment**

**Endpoint:** `PATCH /admin/:payoutId/complete`

_Call this after successful Stripe payment processing on frontend_

```http
PATCH /api/v1/payouts/admin/68ec20bfc695fa7c82804ae1/complete
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json

{
  "stripePaymentIntentId": "pi_1234567890ABCDEF",
  "adminNotes": "Payment completed successfully via Stripe"
}
```

**✅ Success Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "68ec20bfc695fa7c82804ae1",
    "status": "completed",
    "stripePaymentIntentId": "pi_1234567890ABCDEF",
    "completedDate": "2024-10-13T12:00:00.000Z",
    "adminNotes": "Processing payment via Stripe | Payment completed successfully via Stripe",
    "transactionReference": "TXN_674B1234567890",
    "requestedPoints": 100,
    "amountInEuros": 150,
    "paymentMethod": "stripe"
  },
  "message": "Payment completed successfully via Stripe"
}
```

**🔔 Provider Notification Sent:**

```json
{
  "type": "withdrawal_approved",
  "title": "Withdrawal Completed",
  "message": "Your withdrawal request of 100 points has been processed successfully.",
  "priority": "high",
  "relatedData": {
    "payoutId": "68ec20bfc695fa7c82804ae1",
    "transactionReference": "TXN_674B1234567890",
    "amountInEuros": 150,
    "stripePaymentIntentId": "pi_1234567890ABCDEF"
  }
}
```

---

### **Step 2B: Payment Failure - Mark as Failed**

**Endpoint:** `PATCH /admin/:payoutId/fail`

_Call this if Stripe payment processing fails on frontend_

```http
PATCH /api/v1/payouts/admin/68ec20bfc695fa7c82804ae1/fail
Authorization: Bearer ADMIN_JWT_TOKEN
Content-Type: application/json

{
  "errorMessage": "Payment failed: Your card was declined.",
  "adminNotes": "Stripe payment failed - will retry with different payment method"
}
```

**✅ Success Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "_id": "68ec20bfc695fa7c82804ae1",
    "status": "failed",
    "errorMessage": "Payment failed: Your card was declined.",
    "processedDate": "2024-10-13T12:00:00.000Z",
    "adminNotes": "Processing payment via Stripe | Stripe payment failed - will retry with different payment method",
    "requestedPoints": 100
  },
  "message": "Payment marked as failed. Points have been refunded to provider."
}
```

**🔔 Provider Notification Sent:**

```json
{
  "type": "withdrawal_rejected",
  "title": "Withdrawal Payment Failed",
  "message": "Your withdrawal request of 100 points failed during payment processing. Points have been refunded.",
  "priority": "high",
  "relatedData": {
    "payoutId": "68ec20bfc695fa7c82804ae1",
    "errorMessage": "Payment failed: Your card was declined.",
    "refundedPoints": 100
  }
}
```

---

## 🔧 **Frontend Implementation Example**

### **JavaScript Implementation**

```javascript
class PayoutProcessor {
  constructor(adminToken, stripePublishableKey) {
    this.adminToken = adminToken;
    this.stripe = Stripe(stripePublishableKey);
    this.baseURL = "http://localhost:2500/api/v1/payouts";
  }

  async approveAndProcessPayout(payoutId, adminNotes = "") {
    try {
      // Step 1: Approve the payout
      console.log("🔄 Approving payout...");
      const approvalResponse = await this.approvePayout(payoutId, adminNotes);

      if (!approvalResponse.success) {
        throw new Error(approvalResponse.message);
      }

      const { payout, stripePaymentIntent } = approvalResponse.data;

      // Step 2: Process payment with Stripe
      console.log("💳 Processing Stripe payment...");
      const paymentResult =
        await this.processStripePayment(stripePaymentIntent);

      if (paymentResult.success) {
        // Step 3A: Mark as completed
        console.log("✅ Completing payment...");
        return await this.completePayment(
          payoutId,
          paymentResult.paymentIntentId
        );
      } else {
        // Step 3B: Mark as failed
        console.log("❌ Marking payment as failed...");
        return await this.failPayment(payoutId, paymentResult.error);
      }
    } catch (error) {
      console.error("💥 Payout processing error:", error);

      // Try to mark as failed if we have the payout ID
      if (payoutId) {
        await this.failPayment(payoutId, error.message);
      }

      throw error;
    }
  }

  // Step 1: Approve payout
  async approvePayout(payoutId, adminNotes) {
    const response = await fetch(`${this.baseURL}/admin/${payoutId}/approve`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${this.adminToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ adminNotes }),
    });

    return await response.json();
  }

  // Step 2: Process Stripe payment
  async processStripePayment(paymentIntentData) {
    try {
      // Create payment intent on Stripe
      const { error, paymentIntent } = await this.stripe.confirmCardPayment(
        "client_secret_from_your_stripe_setup", // You'll need to create this
        {
          payment_method: {
            card: this.cardElement, // Your Stripe card element
            billing_details: {
              name: "Admin Processing Payment",
            },
          },
        }
      );

      if (error) {
        return {
          success: false,
          error: error.message,
        };
      }

      return {
        success: true,
        paymentIntentId: paymentIntent.id,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Step 3A: Complete payment
  async completePayment(payoutId, stripePaymentIntentId, adminNotes = "") {
    const response = await fetch(`${this.baseURL}/admin/${payoutId}/complete`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${this.adminToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        stripePaymentIntentId,
        adminNotes,
      }),
    });

    return await response.json();
  }

  // Step 3B: Mark as failed
  async failPayment(payoutId, errorMessage, adminNotes = "") {
    const response = await fetch(`${this.baseURL}/admin/${payoutId}/fail`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${this.adminToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        errorMessage,
        adminNotes,
      }),
    });

    return await response.json();
  }
}

// Usage Example
const processor = new PayoutProcessor(
  "your_admin_jwt_token",
  "pk_test_your_stripe_publishable_key"
);

// Process a payout
processor
  .approveAndProcessPayout(
    "68ec20bfc695fa7c82804ae1",
    "Processing €150 withdrawal for John Doe"
  )
  .then((result) => {
    console.log("Payout processed:", result);
  })
  .catch((error) => {
    console.error("Payout failed:", error);
  });
```

---

## 📋 **API Sequence Summary**

| Step | Endpoint                          | Purpose                              | Required Body                                                   |
| ---- | --------------------------------- | ------------------------------------ | --------------------------------------------------------------- |
| 1    | `PATCH /admin/:payoutId/approve`  | Approve withdrawal & get Stripe data | `{ "adminNotes": "string" }`                                    |
| 2    | _Frontend Stripe Processing_      | Process payment with Stripe          | _Stripe SDK calls_                                              |
| 3A   | `PATCH /admin/:payoutId/complete` | Mark payment as completed            | `{ "stripePaymentIntentId": "string", "adminNotes": "string" }` |
| 3B   | `PATCH /admin/:payoutId/fail`     | Mark payment as failed               | `{ "errorMessage": "string", "adminNotes": "string" }`          |

---

## 🚨 **Error Handling**

### **Common Error Responses**

```json
// 401 - Unauthorized
{
  "success": false,
  "statusCode": 401,
  "message": "Admin authentication failed - req.admin is null"
}

// 404 - Payout not found
{
  "success": false,
  "statusCode": 404,
  "message": "Pending payout request not found"
}

// 400 - Validation error
{
  "success": false,
  "statusCode": 400,
  "message": "Error message is required"
}
```

### **Frontend Error Handling Strategy**

1. **Always check response.success** before proceeding
2. **Implement retry logic** for network failures
3. **Log errors** for debugging
4. **Show user-friendly messages** in UI
5. **Auto-mark as failed** if Stripe processing fails

---

## 🔐 **Authentication Requirements**

All admin endpoints require:

```javascript
headers: {
  'Authorization': 'Bearer YOUR_ADMIN_JWT_TOKEN',
  'Content-Type': 'application/json'
}
```

**Admin token must have:**

- `role: "admin"`
- Valid JWT signature
- `manage_payments` permission

---

## ✅ **Integration Checklist**

- [ ] Admin can approve withdrawals
- [ ] Frontend receives Stripe payment data
- [ ] Stripe payment processing implemented
- [ ] Success flow calls `/complete` endpoint
- [ ] Failure flow calls `/fail` endpoint
- [ ] Provider receives notifications
- [ ] Error handling implemented
- [ ] Admin authentication working
- [ ] Points are refunded on failure
- [ ] Transaction references are tracked

---

## 🔧 **Testing Endpoints**

### **Test Admin Auth**

```http
GET /api/v1/payouts/admin/test
Authorization: Bearer ADMIN_JWT_TOKEN
```

### **Get Payout Details**

```http
GET /api/v1/payouts/admin/68ec20bfc695fa7c82804ae1
Authorization: Bearer ADMIN_JWT_TOKEN
```

### **List All Payouts**

```http
GET /api/v1/payouts/admin/all?status=pending
Authorization: Bearer ADMIN_JWT_TOKEN
```

---

## 📝 **Notes**

1. **Status Flow**: `pending` → `approved` → `completed`/`failed`
2. **Points Management**: Deducted on request, refunded on failure
3. **Notifications**: Sent to providers on completion/failure
4. **Admin Notes**: Concatenated with `|` separator
5. **Transaction Reference**: Generated during approval
6. **Currency**: Always EUR (Euros)
7. **Amount**: Stored in euros, sent to Stripe in cents
