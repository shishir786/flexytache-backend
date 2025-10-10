# Simplified Booking API

## Updated Booking Create Endpoint

**POST** `/api/v1/bookings`

### Required Fields (only 3 fields needed):

1. **serviceId** - ID of the service to book
2. **bookingDate** - Date for the booking (must be in future)
3. **location** - Address or location object

### Optional Fields:

- **notes** - Additional notes for the booking

---

## Request Examples:

### 1. Simple Address (Typed by user)

```json
{
  "serviceId": "6507f1f77bcf86cd7994dce8",
  "bookingDate": "2025-10-15T10:00:00.000Z",
  "location": "123 Main Street, Downtown, New York",
  "notes": "Please call before arrival"
}
```

### 2. Map Coordinates (From map selection)

```json
{
  "serviceId": "6507f1f77bcf86cd7994dce8",
  "bookingDate": "2025-10-15T10:00:00.000Z",
  "location": {
    "address": "Central Park, New York",
    "latitude": 40.785091,
    "longitude": -73.968285
  },
  "notes": "Near the fountain"
}
```

### 3. Alternative Coordinates Format

```json
{
  "serviceId": "6507f1f77bcf86cd7994dce8",
  "bookingDate": "2025-10-15T10:00:00.000Z",
  "location": {
    "address": "Times Square, New York",
    "coordinates": {
      "latitude": 40.758896,
      "longitude": -73.98513
    }
  }
}
```

---

## Response Format:

```json
{
  "statusCode": 201,
  "message": "Booking created successfully",
  "data": {
    "_id": "booking_id",
    "user": { "fullName": "John Doe", "email": "john@example.com" },
    "service": { "title": "House Cleaning", "category": "cleaning" },
    "provider": { "fullName": "Jane Provider", "email": "jane@example.com" },
    "bookingDate": "2025-10-15T10:00:00.000Z",
    "location": {
      "address": "123 Main Street, Downtown, New York",
      "coordinates": {
        "latitude": 40.785091,
        "longitude": -73.968285
      }
    },
    "status": "pending",
    "paymentStatus": "pending",
    "notes": "Please call before arrival",
    "createdAt": "2025-10-02T...",
    "updatedAt": "2025-10-02T..."
  }
}
```

---

## Benefits:

✅ **Simple**: Only 3 required fields
✅ **Flexible**: Supports both typed address and map coordinates
✅ **Frontend-friendly**: Easy to integrate with maps
✅ **Minimal**: No complex pricing/time calculations upfront
✅ **Extensible**: Additional fields can be added later

```

// Simplified coupon dropdown
const getAvailableCoupons = async () => {
  const response = await fetch('/api/v1/loyalty/coupons/history?status=active', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const data = await response.json();

  return data.data.coupons; // All available coupons ready to use!
};

// No activation step needed - direct booking
const createBookingWithCoupon = async (bookingData, couponId) => {
  const response = await fetch(`/api/v1/bookings/service/${serviceId}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      ...bookingData,
      couponId: couponId  // Direct usage!
    })
  });

  return response.json();
};
```

Simplified Coupon System - No Activation Required!
🎯 New User-Friendly Flow:
User earns coupon → Available immediately for 7 days
User books service → Can select any available coupon directly
Coupon applied → Discount calculated and coupon marked as used
📱 Frontend Integration (Simplified)
Get Available Coupons for Dropdown:
Response: Returns all available coupons (not used, not expired)

Create Booking with Coupon (Direct Usage):
Request Body:

🔧 Updated Business Logic:
Coupon Validation (Simplified):
✅ Coupon exists and belongs to user
✅ Coupon is not used (isUsed: false)
✅ Coupon is not expired (expiresAt > now)
❌ <del>Coupon is activated</del> (Removed!)
