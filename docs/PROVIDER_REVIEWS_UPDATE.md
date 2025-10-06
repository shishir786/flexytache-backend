# Provider Reviews API Update

## Overview

Updated the review system to remove user reviews endpoint and modified provider reviews to automatically extract provider ID from authenticated user, similar to how serviceId is extracted from booking.

## Changes Made

### 1. Removed User Reviews Endpoint

❌ **Removed:** `GET /api/v1/reviews/my-reviews` - Get user's own reviews
❌ **Removed:** `getUserReviews` controller function

### 2. Enhanced Provider Reviews Endpoint

#### Updated Route Structure

- ✅ **Public Route:** `GET /api/v1/reviews/provider/:providerId` - Get reviews for any provider (public)
- ✅ **Protected Route:** `GET /api/v1/reviews/my-provider-reviews` - Get reviews for authenticated provider

#### Smart Provider ID Extraction

The `getProviderReviews` function now handles both cases:

```javascript
const providerId = req.params.providerId || req.user._id;
```

**Logic:**

- If `providerId` exists in params → Use it (public route)
- If no `providerId` in params → Extract from authenticated user (protected route)

## Current API Endpoints

### Public Routes

- `GET /api/v1/reviews/service/:serviceId` - Get reviews for a specific service
- `GET /api/v1/reviews/provider/:providerId` - Get reviews for a specific provider

### Protected Routes (require authentication)

- `POST /api/v1/reviews/booking/:bookingId` - Create review for booking
- `GET /api/v1/reviews/my-provider-reviews` - Get reviews for authenticated provider
- `PATCH /api/v1/reviews/:reviewId` - Update a review
- `DELETE /api/v1/reviews/:reviewId` - Delete a review

## Usage Examples

### Get Reviews for Authenticated Provider

```bash
GET /api/v1/reviews/my-provider-reviews?page=1&limit=10
Authorization: Bearer <jwt_token>
```

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "reviews": [...],
    "stats": {
      "averageRating": 4.5,
      "totalReviews": 25,
      "categoryAverages": {
        "service": 4.6,
        "behavior": 4.4,
        "timeManagement": 4.3,
        "price": 4.7
      },
      "ratingBreakdown": {
        "5": 15,
        "4": 8,
        "3": 2,
        "2": 0,
        "1": 0
      }
    },
    "pagination": {
      "currentPage": 1,
      "totalPages": 3,
      "totalReviews": 25,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  },
  "message": "Provider reviews retrieved successfully",
  "success": true
}
```

### Get Reviews for Specific Provider (Public)

```bash
GET /api/v1/reviews/provider/60d5f1b3e6b3a1b4e8f3e8a0?page=1&limit=10&rating=5
```

## Benefits

### For Providers

- ✅ **Simplified Access** - Get their own reviews without specifying ID
- ✅ **Automatic Authentication** - Provider ID extracted from JWT token
- ✅ **Consistent API Pattern** - Similar to booking → serviceId extraction

### For Frontend

- ✅ **Cleaner Integration** - No need to pass provider ID for own reviews
- ✅ **Security** - Can only access own reviews when authenticated
- ✅ **Flexibility** - Can still access any provider's reviews via public route

### For Backend

- ✅ **DRY Principle** - Single function handles both public and private cases
- ✅ **Reduced Code** - Removed unnecessary getUserReviews function
- ✅ **Consistent Patterns** - Similar extraction logic as booking endpoints

## Server Status

✅ Server running successfully on `http://localhost:2500`
✅ MongoDB connection stable
✅ All endpoints ready for testing
