# Provider Booking Revision System Implementation

## Overview

This document details the complete implementation of the provider booking revision system that allows providers to revise their offers before accepting bookings, with automatic user notifications and response handling.

## System Architecture

### 1. Database Schema Enhancement

**File**: `src/providerBookings/schema/providerBooking.model.js`

Added `revisedOffer` schema to ProviderBooking model:

```javascript
revisedOffer: {
  isActive: { type: Boolean, default: false },
  availableOnClientTime: { type: Boolean },
  quoteDetails: { type: String },
  newPrice: { type: Number },
  newDate: { type: Date },
  sentAt: { type: Date },
  userResponse: {
    type: String,
    enum: ["pending", "accepted", "rejected"],
    default: "pending"
  },
  respondedAt: { type: Date }
}
```

### 2. API Endpoints

#### A. Send Revised Offer (Provider)

**Route**: `POST /api/provider-bookings/:bookingId/send-revised-offer`
**Controller**: `sendRevisedOffer`

**Request Body**:

```json
{
  "availableOnClientTime": true,
  "quoteDetails": "Updated service details",
  "newPrice": 150,
  "newDate": "2024-01-15T10:00:00Z" // Required only if availableOnClientTime is false
}
```

**Features**:

- Validates booking exists and provider has access
- Only allows revisions for "booking-request" status
- Creates automatic notification for user
- Supports both time-flexible and time-specific revisions

#### B. Get User's Revised Offers (User)

**Route**: `GET /api/provider-bookings/revised-offers`
**Controller**: `getUserRevisedOffers`

**Query Parameters**:

- `status`: "pending" | "accepted" | "rejected" | "all" (default: "pending")
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)

**Response**:

```json
{
  "offers": [
    {
      "bookingId": "booking123",
      "provider": { "fullname": "John Doe", "avatar": "..." },
      "service": { "title": "Service Name", "pointsPrice": 100 },
      "originalDate": "2024-01-10T10:00:00Z",
      "originalPrice": 100,
      "revisedOffer": {
        "availableOnClientTime": false,
        "quoteDetails": "Updated details",
        "newPrice": 150,
        "newDate": "2024-01-15T10:00:00Z",
        "sentAt": "2024-01-01T12:00:00Z",
        "userResponse": "pending"
      },
      "location": "..."
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalOffers": 25,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

#### C. Respond to Revised Offer (User)

**Route**: `PATCH /api/provider-bookings/:bookingId/respond-revised-offer`
**Controller**: `respondToRevisedOffer`

**Request Body**:

```json
{
  "response": "accepted" // or "rejected"
}
```

**Features**:

- Updates booking terms if accepted (price, date)
- Handles coupon recalculation for new prices
- Updates both ProviderBooking and original Booking records
- Creates notification for provider
- Deactivates the revised offer

### 3. Notification Integration

The system integrates with the existing notification system similar to the loyalty module:

#### User Notifications (Revised Offer Received)

```javascript
{
  title: "📝 Revised Offer Received",
  message: "Provider Name has sent a revised offer for 'Service Title'...",
  type: "booking_revised_offer",
  relatedData: {
    bookingId: "...",
    providerId: "...",
    serviceId: "...",
    newPrice: 150,
    newDate: "..."
  }
}
```

#### Provider Notifications (Offer Response)

```javascript
{
  title: "✅ Revised Offer Accepted" // or "❌ Revised Offer Rejected",
  message: "User Name has accepted/rejected your revised offer...",
  type: "booking_offer_accepted" // or "booking_offer_rejected",
  relatedData: {
    bookingId: "...",
    userId: "...",
    serviceId: "...",
    response: "accepted"
  }
}
```

### 4. Business Logic

#### Price Calculation

When a revised offer is accepted:

1. Update `servicePointsPrice` with new price
2. If coupon is applied, recalculate discount:
   - Maintain same discount percentage
   - Update `discountAmount` and `finalPrice`
3. Update both ProviderBooking and original Booking records

#### Date Handling

- `availableOnClientTime: true`: Keep original booking date
- `availableOnClientTime: false`: Use `newDate` from revision

#### Status Management

- Revised offers can only be sent for "booking-request" status
- Once responded to, `isActive` becomes false
- Response timestamps are tracked

### 5. Route Configuration

**File**: `src/providerBookings/providerBooking.routes.js`

```javascript
// Revised offer operations
router.route("/:bookingId/send-revised-offer").post(sendRevisedOffer); // Provider
router.route("/revised-offers").get(getUserRevisedOffers); // User
router.route("/:bookingId/respond-revised-offer").patch(respondToRevisedOffer); // User
```

## Usage Flow

### 1. Provider Sends Revision

1. Provider reviews booking request
2. Decides to revise offer (price/date/details)
3. Calls `POST /api/provider-bookings/:bookingId/send-revised-offer`
4. System creates notification for user

### 2. User Views Revisions

1. User receives notification
2. Calls `GET /api/provider-bookings/revised-offers` to see pending offers
3. Reviews revised terms vs original booking

### 3. User Responds

1. User decides to accept or reject
2. Calls `PATCH /api/provider-bookings/:bookingId/respond-revised-offer`
3. If accepted: booking terms updated, provider notified
4. If rejected: offer closed, provider notified

## Testing Considerations

### Test Cases

1. **Send Revised Offer**:
   - Valid revision with new price
   - Revision with new date and price
   - Invalid bookingId
   - Non-provider access
   - Wrong booking status

2. **Get Revised Offers**:
   - Pagination functionality
   - Status filtering
   - Empty results
   - Multiple offers

3. **Respond to Offer**:
   - Accept revision
   - Reject revision
   - Already responded offer
   - Invalid response value
   - Coupon recalculation

### Database Verification

- Check notification creation
- Verify booking updates
- Confirm price calculations
- Validate status changes

## Integration Points

### 1. Existing Systems

- **Notification Service**: Automatic notification creation
- **Booking System**: Updates original booking records
- **Points System**: Handles price changes with coupons
- **Provider Dashboard**: Shows revision capabilities

### 2. Future Enhancements

- Email notifications for revisions
- Revision history tracking
- Multiple revision rounds
- Auto-expiry of offers
- Push notifications

## Error Handling

### Validation Errors

- Missing required fields (400)
- Invalid booking status (400)
- Missing newDate when not available on client time (400)

### Authorization Errors

- Booking not found or no access (404)
- Invalid response values (400)

### System Errors

- Notification creation failures (logged, operation continues)
- Database update failures (transaction rollback)

## Performance Considerations

### Database Queries

- Efficient filtering with indexed fields
- Pagination for large result sets
- Populated fields only when needed

### Notification System

- Async notification creation
- Failure handling without blocking main operation
- Batch processing for multiple notifications

## Security Features

### Authorization

- Provider can only revise their own bookings
- User can only respond to their own offers
- Booking status validation

### Data Validation

- Input sanitization
- Enum validation for responses
- Date format validation

## Conclusion

The revision system provides a complete workflow for providers to modify booking offers before acceptance, with automatic notifications and proper business logic handling. The implementation follows existing patterns in the codebase and integrates seamlessly with the notification and booking systems.
