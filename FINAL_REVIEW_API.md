# Final Review API Structure

## Overview

Simplified review API with clean, straightforward endpoints that are perfect for frontend integration, especially for displaying reviews on provider profiles.

## Current API Endpoints

### Public Routes (No Authentication Required)

- `GET /api/v1/reviews/service/:serviceId` - Get reviews for a specific service
- `GET /api/v1/reviews/provider/:providerId` - Get reviews for a specific provider

### Protected Routes (Authentication Required)

- `POST /api/v1/reviews/booking/:bookingId` - Create review for completed booking
- `PATCH /api/v1/reviews/:reviewId` - Update a review
- `DELETE /api/v1/reviews/:reviewId` - Delete a review

## API Usage Examples

### 1. Get Provider Reviews (Perfect for Provider Profiles)

```bash
GET /api/v1/reviews/provider/60d5f1b3e6b3a1b4e8f3e8a0?page=1&limit=10&rating=5
```

**Query Parameters:**

- `page` (optional) - Page number for pagination (default: 1)
- `limit` (optional) - Number of reviews per page (default: 10)
- `rating` (optional) - Filter by specific rating (1-5)

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "reviews": [
      {
        "_id": "review_id",
        "serviceId": {
          "_id": "service_id",
          "name": "House Cleaning",
          "description": "Professional cleaning service"
        },
        "userId": {
          "_id": "user_id",
          "fullname": "John Doe",
          "avatar": "avatar_url"
        },
        "ratings": {
          "service": 5,
          "behavior": 4,
          "timeManagement": 5,
          "price": 4
        },
        "overallRating": 4.5,
        "comment": "Excellent service! Very professional.",
        "createdAt": "2025-10-05T...",
        "status": "active"
      }
    ],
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

### 2. Get Service Reviews

```bash
GET /api/v1/reviews/service/60d5f1b3e6b3a1b4e8f3e8b0?page=1&limit=5
```

### 3. Create Review for Booking

```bash
POST /api/v1/reviews/booking/60d5f1b3e6b3a1b4e8f3e8b1
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "ratings": {
    "service": 5,
    "behavior": 4,
    "timeManagement": 5,
    "price": 4
  },
  "comment": "The service was excellent and the provider was very professional."
}
```

### 4. Update Review

```bash
PATCH /api/v1/reviews/60d5f1b3e6b3a1b4e8f3e8c0
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "ratings": {
    "service": 4,
    "behavior": 5,
    "timeManagement": 4,
    "price": 4
  },
  "comment": "Updated my review after reconsideration."
}
```

### 5. Delete Review

```bash
DELETE /api/v1/reviews/60d5f1b3e6b3a1b4e8f3e8c0
Authorization: Bearer <jwt_token>
```

## Frontend Integration Benefits

### For Provider Profiles

- ✅ **Simple URL Structure** - `/api/v1/reviews/provider/{providerId}`
- ✅ **No Authentication Required** - Public access to view reviews
- ✅ **Rich Data** - Includes user info, service details, and comprehensive stats
- ✅ **Flexible Filtering** - Filter by rating, paginate results
- ✅ **Complete Statistics** - Overall and category-wise averages

### For Service Pages

- ✅ **Service-Specific Reviews** - `/api/v1/reviews/service/{serviceId}`
- ✅ **Detailed Insights** - User feedback specific to that service
- ✅ **Rating Breakdown** - See distribution of ratings

### For User Actions

- ✅ **Booking-Based Reviews** - Direct flow from completed booking to review
- ✅ **Automatic Data Extraction** - ServiceId and ProviderId from booking
- ✅ **Simplified Payload** - Only send ratings and comment

## Data Flow

### Review Creation Flow

1. User completes a booking
2. Frontend calls `POST /api/v1/reviews/booking/{bookingId}`
3. Backend validates booking ownership and completion
4. Backend extracts serviceId and providerId from booking
5. Backend creates review with multi-category ratings
6. Backend auto-calculates overall rating
7. Backend updates provider and service statistics

### Profile Display Flow

1. Frontend displays provider profile
2. Frontend calls `GET /api/v1/reviews/provider/{providerId}`
3. Backend returns reviews with pagination and statistics
4. Frontend displays reviews, ratings, and stats on profile

## Server Status

✅ Server running successfully on `http://localhost:2500`
✅ All endpoints tested and working
✅ Ready for frontend integration
