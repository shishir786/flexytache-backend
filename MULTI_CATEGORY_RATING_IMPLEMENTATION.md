# Multi-Category Rating System Implementation

## Overview

The review system has been successfully updated to support multi-category ratings based on the UI mockup requirements. Users can now rate services across four specific dimensions instead of a single overall rating.

## Rating Categories

The new rating system includes these categories:

1. **Service** - Quality of the service provided
2. **Behavior** - Provider's conduct and professionalism
3. **Time Management** - Punctuality and time efficiency
4. **Price** - Value for money and pricing fairness

## Schema Changes

### Review Model (`src/reviews/schema/review.model.js`)

**Previous Structure:**

```javascript
rating: {
  type: Number,
  required: true,
  min: 1,
  max: 5
}
```

**New Structure:**

```javascript
ratings: {
  service: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: {
      validator: Number.isInteger,
      message: 'Service rating must be an integer'
    }
  },
  behavior: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: {
      validator: Number.isInteger,
      message: 'Behavior rating must be an integer'
    }
  },
  timeManagement: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: {
      validator: Number.isInteger,
      message: 'Time management rating must be an integer'
    }
  },
  price: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: {
      validator: Number.isInteger,
      message: 'Price rating must be an integer'
    }
  }
},
overallRating: {
  type: Number,
  min: 1,
  max: 5
}
```

### Automatic Overall Rating Calculation

A pre-save middleware automatically calculates the overall rating:

```javascript
reviewSchema.pre("save", function (next) {
  if (this.ratings) {
    const { service, behavior, timeManagement, price } = this.ratings;
    this.overallRating =
      Math.round(((service + behavior + timeManagement + price) / 4) * 10) / 10;
  }
  next();
});
```

## API Changes

### Create Review Endpoint

**POST** `/api/reviews`

**Previous Request Body:**

```json
{
  "serviceId": "service_id",
  "rating": 4,
  "title": "Great service",
  "comment": "Very satisfied",
  "bookingId": "booking_id"
}
```

**New Request Body:**

```json
{
  "serviceId": "service_id",
  "ratings": {
    "service": 5,
    "behavior": 4,
    "timeManagement": 4,
    "price": 3
  },
  "title": "Great service",
  "comment": "Very satisfied",
  "bookingId": "booking_id"
}
```

### Update Review Endpoint

**PUT** `/api/reviews/:reviewId`

**New Request Body:**

```json
{
  "ratings": {
    "service": 5,
    "behavior": 5,
    "timeManagement": 4,
    "price": 4
  },
  "title": "Updated title",
  "comment": "Updated comment"
}
```

## Enhanced Statistics

### Service Statistics

The `getServiceStats` static method now returns:

```json
{
  "averageRating": 4.2,
  "totalReviews": 15,
  "categoryAverages": {
    "service": 4.3,
    "behavior": 4.1,
    "timeManagement": 4.0,
    "price": 4.4
  },
  "ratingBreakdown": {
    "5": 6,
    "4": 5,
    "3": 3,
    "2": 1,
    "1": 0
  }
}
```

### Provider Statistics

The `getProviderStats` static method provides similar detailed statistics across all provider services.

## Database Indexes

Updated indexes for optimal query performance:

```javascript
reviewSchema.index({ serviceId: 1, overallRating: -1 });
reviewSchema.index({ providerId: 1, overallRating: -1 });
reviewSchema.index({ userId: 1, serviceId: 1 }, { unique: true });
```

## Validation

- Each rating category must be an integer between 1-5
- All four categories are required when creating/updating reviews
- Overall rating is automatically calculated and cannot be manually set
- Maintains existing business rules (one review per user per service)

## Backward Compatibility

- All existing review-related endpoints maintain the same URLs
- Response format includes both individual category ratings and calculated overall rating
- Provider and service rating statistics are automatically updated
- Filtering by rating now uses overall rating ranges for better UX

## Testing

The server has been tested and is running successfully on `http://localhost:2500` with all new functionality integrated.

## Migration Notes

For existing data:

- Old `rating` field data would need to be migrated to the new structure
- Consider running a migration script to populate `overallRating` field
- Update any frontend components to use the new ratings object structure

## Frontend Integration

The UI should now send ratings as an object with four properties and display:

- Individual category ratings (stars for each)
- Calculated overall rating
- Enhanced statistics showing category breakdowns
- Improved filtering based on overall rating ranges
