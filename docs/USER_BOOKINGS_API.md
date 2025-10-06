# User Bookings API Documentation

## Base URL

```
/api/v1/bookings
```

All routes require authentication (Bearer token in Authorization header).

---

## 1. **Create Booking**

### `POST /api/v1/bookings/service/:serviceId`

Create a new booking for a specific service.

**URL Parameters:**

- `serviceId` (string, required) - The ID of the service to book

**Request Body:**

```json
{
  "bookingDate": "2025-10-07T14:30:00.000Z",
  "address": "123 Main Street, City, State",
  "apartmentNumber": "Apt 5B",
  "details": "Please clean the kitchen thoroughly"
}
```

**Required Fields:**

- `bookingDate` (string, ISO date) - Must be in the future
- `address` (string) - Service location address

**Optional Fields:**

- `apartmentNumber` (string) - Apartment/unit number
- `details` (string, max 1000 chars) - Additional booking details

**Response:**

```json
{
  "statusCode": 201,
  "data": {
    "_id": "booking_id",
    "user": {
      "_id": "user_id",
      "fullName": "John Doe",
      "email": "john@example.com"
    },
    "service": {
      "_id": "service_id",
      "title": "Deep Cleaning",
      "category": "category_id",
      "description": "Professional deep cleaning service"
    },
    "provider": {
      "_id": "provider_id",
      "fullName": "Jane Smith",
      "email": "jane@example.com"
    },
    "bookingDate": "2025-10-07T14:30:00.000Z",
    "location": {
      "address": "123 Main Street, City, State",
      "apartmentNumber": "Apt 5B",
      "coordinates": {
        "latitude": null,
        "longitude": null
      }
    },
    "details": "Please clean the kitchen thoroughly",
    "servicePointsPrice": 100,
    "status": "pending",
    "userCompleted": false,
    "providerCompleted": false,
    "pointsTransferred": false,
    "createdAt": "2025-10-06T10:00:00.000Z",
    "updatedAt": "2025-10-06T10:00:00.000Z"
  },
  "message": "Booking created successfully",
  "success": true
}
```

---

## 2. **Get User Bookings**

### `GET /api/v1/bookings`

Get all bookings for the authenticated user with pagination and filtering.

**Query Parameters:**

- `status` (string, optional) - Filter by booking status
- `page` (number, optional, default: 1) - Page number
- `limit` (number, optional, default: 10) - Items per page

**Valid Status Values:**

- `pending` - Booking is awaiting provider confirmation
- `confirmed` - Provider has confirmed the booking
- `in-progress` - Service is currently being performed
- `completed` - Service has been completed
- `cancelled` - Booking has been cancelled

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "bookings": [
      {
        "_id": "booking_id",
        "service": {
          "_id": "service_id",
          "name": "Deep Cleaning",
          "category": "category_id",
          "duration": 120
        },
        "provider": {
          "_id": "provider_id",
          "fullname": "Jane Smith",
          "email": "jane@example.com"
        },
        "bookingDate": "2025-10-07T14:30:00.000Z",
        "status": "confirmed",
        "createdAt": "2025-10-06T10:00:00.000Z"
      }
    ],
    "totalPages": 3,
    "currentPage": 1,
    "total": 25
  },
  "message": "Bookings retrieved successfully",
  "success": true
}
```

---

## 3. **Get Booking Details**

### `GET /api/v1/bookings/:bookingId`

Get detailed information about a specific booking.

**URL Parameters:**

- `bookingId` (string, required) - The booking ID

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "booking_id",
    "user": {
      "_id": "user_id",
      "fullname": "John Doe",
      "email": "john@example.com"
    },
    "service": {
      "_id": "service_id",
      "name": "Deep Cleaning",
      "category": "category_id",
      "description": "Professional deep cleaning service",
      "duration": 120
    },
    "provider": {
      "_id": "provider_id",
      "fullname": "Jane Smith",
      "email": "jane@example.com"
    },
    "bookingDate": "2025-10-07T14:30:00.000Z",
    "location": {
      "address": "123 Main Street, City, State",
      "apartmentNumber": "Apt 5B",
      "coordinates": {
        "latitude": null,
        "longitude": null
      }
    },
    "details": "Please clean the kitchen thoroughly",
    "status": "confirmed",
    "servicePointsPrice": 100,
    "userCompleted": false,
    "providerCompleted": false,
    "pointsTransferred": false,
    "rating": {
      "stars": null,
      "review": null,
      "ratedAt": null
    },
    "createdAt": "2025-10-06T10:00:00.000Z",
    "updatedAt": "2025-10-06T10:00:00.000Z"
  },
  "message": "Booking retrieved successfully",
  "success": true
}
```

---

## 4. **Cancel Booking**

### `PATCH /api/v1/bookings/:bookingId`

Cancel a booking (can be done by user or provider).

**URL Parameters:**

- `bookingId` (string, required) - The booking ID

**Request Body:**

```json
{
  "reason": "No longer need the service",
  "details": "My schedule changed and I won't be available"
}
```

**Optional Fields:**

- `reason` (string) - Cancellation reason from predefined list
- `details` (string) - Additional cancellation details

**Valid Cancellation Reasons:**

- "No longer need the service"
- "Contractor is note doing the task as I asked"
- "The cleaning needs are more than we originally discussed."
- "The cost is currently outside my budget."
- "There are some safety concerns I need to address first."
- "I can't provide access to the property as planned."
- "Other"

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "booking_id",
    "status": "cancelled",
    "cancelledBy": "user",
    "cancellationReason": "No longer need the service - Additional details: My schedule changed",
    "cancelledAt": "2025-10-06T15:30:00.000Z"
  },
  "message": "Booking cancelled successfully",
  "success": true
}
```

---

## 5. **Update Booking Status** (Provider Only)

### `PATCH /api/v1/bookings/:bookingId/status`

Update the status of a booking (only providers can do this).

**URL Parameters:**

- `bookingId` (string, required) - The booking ID

**Request Body:**

```json
{
  "status": "confirmed"
}
```

**Required Fields:**

- `status` (string) - New booking status

**Valid Status Values:**

- `pending`
- `confirmed`
- `in-progress`
- `completed`
- `cancelled`

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "booking_id",
    "status": "confirmed",
    "updatedAt": "2025-10-06T15:30:00.000Z"
  },
  "message": "Booking status updated successfully",
  "success": true
}
```

---

## 6. **Mark Booking as Completed** (User)

### `PATCH /api/v1/bookings/:bookingId/complete`

Mark a booking as completed from the user's side. If both user and provider mark as completed, points are transferred.

**URL Parameters:**

- `bookingId` (string, required) - The booking ID

**Request Body:** None required

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "booking": {
      "_id": "booking_id",
      "userCompleted": true,
      "userCompletedAt": "2025-10-06T15:30:00.000Z",
      "status": "completed"
    },
    "pointsTransferred": true,
    "message": "Booking completed and points transferred!"
  },
  "message": "Booking marked as completed",
  "success": true
}
```

---

## 7. **Add Rating and Review**

### `POST /api/v1/bookings/:bookingId/rating`

Add a rating and review for a completed booking.

**URL Parameters:**

- `bookingId` (string, required) - The booking ID

**Request Body:**

```json
{
  "stars": 5,
  "review": "Excellent service! Very professional and thorough."
}
```

**Required Fields:**

- `stars` (number) - Rating from 1 to 5

**Optional Fields:**

- `review` (string) - Written review

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "_id": "booking_id",
    "rating": {
      "stars": 5,
      "review": "Excellent service! Very professional and thorough.",
      "ratedAt": "2025-10-06T15:30:00.000Z"
    }
  },
  "message": "Rating added successfully",
  "success": true
}
```

---

## 8. **Get Cancellation Reasons**

### `GET /api/v1/bookings/cancellation-reasons`

Get the list of predefined cancellation reasons for UI dropdown.

**Request Body:** None

**Response:**

```json
{
  "statusCode": 200,
  "data": {
    "reasons": [
      "No longer need the service",
      "Contractor is note doing the task as I asked",
      "The cleaning needs are more than we originally discussed.",
      "The cost is currently outside my budget.",
      "There are some safety concerns I need to address first.",
      "I can't provide access to the property as planned."
    ]
  },
  "message": "Cancellation reasons retrieved successfully",
  "success": true
}
```

---

## Error Responses

All endpoints return error responses in this format:

```json
{
  "statusCode": 400,
  "data": null,
  "message": "Error message describing what went wrong",
  "success": false
}
```

**Common Error Status Codes:**

- `400` - Bad Request (validation errors, missing fields)
- `401` - Unauthorized (not authenticated)
- `403` - Forbidden (not authorized for this action)
- `404` - Not Found (booking/service not found)
- `500` - Internal Server Error

---

## Authentication

All endpoints require a valid JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

The token should be obtained from the login endpoint and contains user information including role (user/provider).
