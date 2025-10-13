# Transaction Module Documentation

## Overview

The transaction module provides comprehensive tracking and analytics for all revenue-generating activities in the platform. It unifies tracking of points purchases and subscription payments into a single, powerful system.

## Base URL

```
http://localhost:2500/api/v1/transactions
```

---

## 🎯 **Supported Transaction Types**

### **1. Points Purchase (`points_purchase`)**

- Users/Providers purchasing points with money
- Tracks points purchased, rate, and balance changes

### **2. Subscription Payment (`subscription_payment`)**

- Premium subscription payments
- Tracks plan type, duration, and subscription details

### **3. Refund (`refund`)**

- Refunds for failed transactions or cancellations

### **4. Fee (`fee`)**

- Platform fees and charges

---

## 🔐 **Authentication & Permissions**

All endpoints require **Admin authentication** with either:

- `view_analytics` permission (read-only access)
- `manage_payments` permission (full access)

```javascript
headers: {
  'Authorization': 'Bearer YOUR_ADMIN_JWT_TOKEN',
  'Content-Type': 'application/json'
}
```

---

## 📊 **API Endpoints**

### **1. Transaction Dashboard**

**Get comprehensive overview of all transaction data**

```http
GET /admin/dashboard?period=30
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "summary": {
      "totalRevenue": 15750.5,
      "totalTransactions": 145,
      "avgTransactionAmount": 108.62,
      "recentRevenue": 3250.0,
      "recentTransactions": 28,
      "currentMonthRevenue": 8950.25,
      "currentMonthTransactions": 67
    },
    "revenueByType": {
      "points_purchase": {
        "revenue": 9500.0,
        "count": 85,
        "avgAmount": 111.76
      },
      "subscription_payment": {
        "revenue": 6250.5,
        "count": 60,
        "avgAmount": 104.17
      }
    },
    "statusBreakdown": {
      "completed": { "count": 140, "totalAmount": 15500.5 },
      "pending": { "count": 3, "totalAmount": 150.0 },
      "failed": { "count": 2, "totalAmount": 100.0 }
    },
    "recentTransactions": [
      {
        "_id": "67890...",
        "type": "points_purchase",
        "amount": 150.0,
        "userId": { "fullname": "John Doe", "email": "john@example.com" },
        "completedAt": "2024-10-13T10:30:00.000Z"
      }
    ],
    "topUsers": [
      {
        "_id": "64f7b...",
        "totalRevenue": 850.0,
        "transactionCount": 8,
        "userDetails": { "fullname": "Top User", "email": "top@example.com" }
      }
    ],
    "currentYearMonthly": [
      {
        "month": 1,
        "monthName": "January",
        "totalRevenue": 2500.0,
        "pointsPurchases": { "amount": 1500.0, "count": 15 },
        "subscriptionPayments": { "amount": 1000.0, "count": 10 }
      }
    ]
  }
}
```

### **2. Transaction Statistics**

**Get overall and recent period statistics**

```http
GET /admin/stats?period=30
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "period": "Last 30 days",
    "overall": {
      "totalRevenue": 15750.5,
      "totalTransactions": 145,
      "avgTransactionAmount": 108.62
    },
    "recent": {
      "recentRevenue": 3250.0,
      "recentTransactions": 28,
      "avgRecentAmount": 116.07
    },
    "byType": {
      "points_purchase": {
        "revenue": 9500.0,
        "count": 85,
        "avgAmount": 111.76
      },
      "subscription_payment": {
        "revenue": 6250.5,
        "count": 60,
        "avgAmount": 104.17
      }
    },
    "byStatus": {
      "completed": { "count": 140, "totalAmount": 15500.5 },
      "pending": { "count": 3, "totalAmount": 150.0 },
      "failed": { "count": 2, "totalAmount": 100.0 }
    }
  }
}
```

### **3. All Transactions**

**Get paginated list of all transactions with filters**

```http
GET /admin/all?page=1&limit=20&type=points_purchase&status=completed&startDate=2024-01-01&endDate=2024-12-31
```

**Query Parameters:**

- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20)
- `type` - Transaction type filter
- `status` - Status filter (pending, completed, failed, refunded)
- `userId` - Filter by specific user
- `userType` - Filter by user type (Provider, User)
- `paymentMethod` - Filter by payment method
- `startDate` - Start date filter (YYYY-MM-DD)
- `endDate` - End date filter (YYYY-MM-DD)
- `sortBy` - Sort field (default: createdAt)
- `sortOrder` - Sort order (asc/desc, default: desc)

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "transactions": [
      {
        "_id": "67890abcdef123456",
        "transactionId": "TXN_1697123456789_abc123",
        "type": "points_purchase",
        "userId": {
          "_id": "64f7b1234567890abcdef123",
          "fullname": "John Doe",
          "email": "john@example.com",
          "avatar": "avatar_url"
        },
        "amount": 150.0,
        "currency": "EUR",
        "status": "completed",
        "paymentMethod": "stripe",
        "pointsDetails": {
          "pointsPurchased": 100,
          "pointsRate": 1.5,
          "previousBalance": 50,
          "newBalance": 150
        },
        "paymentGatewayData": {
          "stripePaymentId": "pi_1234567890",
          "gatewayFee": 4.5,
          "netAmount": 145.5
        },
        "description": "Purchase of 100 points",
        "completedAt": "2024-10-13T10:30:00.000Z",
        "createdAt": "2024-10-13T10:25:00.000Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 8,
      "totalTransactions": 145,
      "hasNext": true,
      "hasPrev": false,
      "limit": 20
    }
  }
}
```

### **4. Monthly Revenue Analytics**

**Get revenue breakdown by month for a specific year**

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
        "totalRevenue": 2500.0,
        "totalTransactions": 25,
        "pointsPurchases": {
          "amount": 1500.0,
          "count": 15,
          "average": 100.0
        },
        "subscriptionPayments": {
          "amount": 1000.0,
          "count": 10,
          "average": 100.0
        }
      }
      // ... 11 more months
    ],
    "yearTotals": {
      "totalRevenue": 18500.0,
      "totalTransactions": 180,
      "pointsPurchases": {
        "amount": 11000.0,
        "count": 110
      },
      "subscriptionPayments": {
        "amount": 7500.0,
        "count": 70
      }
    },
    "currency": "EUR",
    "generatedAt": "2024-10-13T12:00:00.000Z"
  }
}
```

### **5. Yearly Revenue Summary**

**Get multi-year revenue comparison**

```http
GET /admin/analytics/yearly?startYear=2020&endYear=2024
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "yearRange": "2020-2024",
    "yearlyData": [
      {
        "year": 2024,
        "totalRevenue": 18500.0,
        "totalTransactions": 180,
        "pointsPurchases": {
          "amount": 11000.0,
          "count": 110
        },
        "subscriptionPayments": {
          "amount": 7500.0,
          "count": 70
        },
        "avgTransactionAmount": 102.78
      }
      // ... other years
    ],
    "grandTotals": {
      "totalRevenue": 65000.0,
      "totalTransactions": 650,
      "pointsPurchases": {
        "amount": 40000.0,
        "count": 400
      },
      "subscriptionPayments": {
        "amount": 25000.0,
        "count": 250
      }
    },
    "totalYears": 5,
    "currency": "EUR"
  }
}
```

### **6. Transactions by Type**

**Get transactions filtered by specific type**

```http
GET /admin/by-type/points_purchase?page=1&limit=20
GET /admin/by-type/subscription_payment?page=1&limit=20
```

Valid types: `points_purchase`, `subscription_payment`, `refund`, `fee`

### **7. User Transaction History**

**Get all transactions for a specific user**

```http
GET /admin/user/64f7b1234567890abcdef123?page=1&limit=20&type=points_purchase
```

### **8. Recent Transactions**

**Get latest completed transactions**

```http
GET /admin/recent?limit=10
```

### **9. Top Revenue Users**

**Get users generating most revenue in a period**

```http
GET /admin/top-users?limit=10&period=30
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "topUsers": [
      {
        "_id": "64f7b1234567890abcdef123",
        "totalRevenue": 1250.0,
        "transactionCount": 12,
        "avgTransactionAmount": 104.17,
        "userType": "Provider",
        "userDetails": {
          "fullname": "John Doe",
          "email": "john@example.com",
          "avatar": "avatar_url"
        }
      }
    ],
    "period": "Last 30 days",
    "limit": 10,
    "generatedAt": "2024-10-13T12:00:00.000Z"
  }
}
```

### **10. Revenue Comparison**

**Compare current period with previous period**

```http
GET /admin/revenue-comparison?currentPeriod=30&comparisonPeriod=30
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "currentPeriod": {
      "days": 30,
      "revenue": 3250.0,
      "transactions": 28,
      "avgAmount": 116.07
    },
    "comparisonPeriod": {
      "days": 30,
      "revenue": 2800.0,
      "transactions": 25,
      "avgAmount": 112.0
    },
    "changes": {
      "revenue": {
        "amount": 450.0,
        "percentage": 16.07
      },
      "transactions": {
        "count": 3,
        "percentage": 12.0
      }
    },
    "generatedAt": "2024-10-13T12:00:00.000Z"
  }
}
```

---

## 🔌 **Integration with Existing Systems**

### **Points Purchase Integration**

When a user purchases points, create a transaction record:

```javascript
import TransactionService from "../transactions/transaction.service.js";

// In your points purchase controller
const pointsPurchaseTransaction =
  await TransactionService.createPointsPurchaseTransaction({
    userId: req.user._id,
    userType: "Provider",
    amount: 150.0,
    pointsPurchased: 100,
    pointsRate: 1.5,
    previousBalance: 50,
    newBalance: 150,
    paymentMethod: "stripe",
    stripePaymentId: "pi_1234567890",
    gatewayFee: 4.5,
    description: "Purchase of 100 points",
  });
```

### **Subscription Payment Integration**

When a subscription payment is made:

```javascript
// In your subscription controller
const subscriptionTransaction =
  await TransactionService.createSubscriptionTransaction({
    userId: req.user._id,
    userType: "Provider",
    amount: 99.99,
    subscriptionId: subscription._id,
    planType: "premium",
    duration: 30,
    startDate: new Date(),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    paymentMethod: "stripe",
    stripePaymentId: "pi_0987654321",
    gatewayFee: 2.99,
  });
```

---

## 📋 **Transaction Schema Details**

### **Core Fields**

- `transactionId` - Unique identifier (auto-generated)
- `type` - Transaction type enum
- `userId` - Reference to user/provider
- `userType` - 'Provider' or 'User'
- `amount` - Transaction amount in EUR
- `currency` - Currency code (default: EUR)
- `status` - pending/completed/failed/refunded
- `paymentMethod` - Payment method used

### **Points Purchase Fields**

- `pointsDetails.pointsPurchased` - Number of points purchased
- `pointsDetails.pointsRate` - EUR per point rate
- `pointsDetails.previousBalance` - Balance before purchase
- `pointsDetails.newBalance` - Balance after purchase

### **Subscription Fields**

- `subscriptionDetails.subscriptionId` - Reference to subscription
- `subscriptionDetails.planType` - Plan type (basic/premium/enterprise)
- `subscriptionDetails.duration` - Duration in days
- `subscriptionDetails.startDate` - Subscription start
- `subscriptionDetails.endDate` - Subscription end

### **Payment Gateway Fields**

- `paymentGatewayData.stripePaymentId` - Stripe payment ID
- `paymentGatewayData.gatewayFee` - Gateway processing fee
- `paymentGatewayData.netAmount` - Amount after fees

---

## 🚨 **Error Responses**

### **Common Errors**

```json
// 401 - Unauthorized
{
  "success": false,
  "statusCode": 401,
  "message": "Admin authentication failed"
}

// 400 - Invalid request
{
  "success": false,
  "statusCode": 400,
  "message": "Year must be between 2020 and 2030"
}

// 400 - Invalid transaction type
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid transaction type. Valid types: points_purchase, subscription_payment, refund, fee"
}
```

---

## 📊 **Analytics Capabilities**

### **Revenue Insights**

- ✅ Monthly revenue breakdown by type
- ✅ Year-over-year growth analysis
- ✅ Period-to-period comparisons
- ✅ Average transaction amounts
- ✅ Revenue distribution by payment method

### **Transaction Analytics**

- ✅ Transaction volume trends
- ✅ Success/failure rates
- ✅ Processing time analysis
- ✅ Gateway fee analysis

### **User Analytics**

- ✅ Top revenue generating users
- ✅ User transaction patterns
- ✅ Customer lifetime value
- ✅ Retention analysis through transactions

### **Business Intelligence**

- ✅ Points vs subscription revenue split
- ✅ Payment method preferences
- ✅ Seasonal revenue patterns
- ✅ Growth forecasting data

---

## 🔧 **Database Indexes**

The transaction model includes optimized indexes for:

- ✅ Date-based queries (`createdAt`)
- ✅ Type-based filtering (`type`, `createdAt`)
- ✅ User-specific queries (`userId`, `createdAt`)
- ✅ Status filtering (`status`, `createdAt`)
- ✅ Complex analytics queries (compound indexes)

---

## 🎯 **Key Features**

✅ **Unified tracking** - All revenue sources in one place
✅ **Admin-only access** - Secure financial data
✅ **Comprehensive analytics** - Monthly, yearly, and custom periods
✅ **Real-time insights** - Live transaction tracking
✅ **Revenue comparison** - Period-over-period analysis
✅ **Top performers** - Identify high-value users
✅ **Gateway integration** - Track fees and net amounts
✅ **Flexible filtering** - Query by any combination of fields
✅ **Scalable design** - Optimized for large datasets
✅ **Future-ready** - Easy to add new transaction types

---

## 📈 **Usage Examples**

### **Dashboard Widget Data**

```javascript
// Get dashboard data for admin panel
const dashboardData = await fetch(
  "/api/v1/transactions/admin/dashboard?period=30"
);
```

### **Monthly Revenue Chart**

```javascript
// Get monthly data for revenue chart
const monthlyData = await fetch(
  "/api/v1/transactions/admin/analytics/monthly?year=2024"
);
```

### **User Analysis**

```javascript
// Analyze specific user's transaction history
const userTransactions = await fetch(
  "/api/v1/transactions/admin/user/64f7b1234567890abcdef123"
);
```

### **Performance Comparison**

```javascript
// Compare this month vs last month
const comparison = await fetch(
  "/api/v1/transactions/admin/revenue-comparison?currentPeriod=30&comparisonPeriod=30"
);
```

This transaction module provides complete visibility into your platform's revenue streams with powerful analytics and reporting capabilities!
