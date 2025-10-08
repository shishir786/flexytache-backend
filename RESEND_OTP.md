# Resend OTP Implementation

## Overview

Added a resend OTP endpoint for provider bookings to allow providers to resend service OTP codes to users when needed.

## New Endpoint

- **Route**: `POST /api/provider-bookings/:bookingId/resend-otp`
- **Method**: `resendServiceOTP`
- **Authentication**: Required (Provider only)

## Features

### 1. Rate Limiting

- Prevents spam by enforcing a 2-minute cooldown between OTP requests
- Returns remaining wait time if called too soon

### 2. Status Validation

- Only allows resend for "accepted" or "pending" bookings
- Ensures booking date is today or has passed
- Requires initial OTP to have been generated first

### 3. Automatic Tracking

- Increments `resendCount` in the database
- Updates generation timestamp for rate limiting
- Maintains OTP expiration time (30 minutes)

### 4. Email Integration

- Automatically sends new OTP to user's email
- Uses same email template as initial OTP generation
- Includes error handling for email failures

## API Usage

### Request

```javascript
POST /api/provider-bookings/64f1234567890abcdef12345/resend-otp
Authorization: Bearer <provider_jwt_token>
```

### Success Response

```javascript
{
  "success": true,
  "statusCode": 200,
  "data": {
    "expiresAt": "2024-01-15T11:00:00.000Z",
    "emailSent": true,
    "userEmail": "user@example.com",
    "resendCount": 2
  },
  "message": "Service OTP resent to user's email successfully"
}
```

### Error Responses

#### Rate Limited

```javascript
{
  "success": false,
  "statusCode": 400,
  "message": "Please wait 1 more minute(s) before requesting a new OTP"
}
```

#### No Initial OTP

```javascript
{
  "success": false,
  "statusCode": 400,
  "message": "No OTP has been generated yet. Please generate OTP first."
}
```

#### Invalid Status

```javascript
{
  "success": false,
  "statusCode": 400,
  "message": "Can only resend OTP for accepted or pending bookings"
}
```

## Database Changes

### New Schema Field

Added to `serviceOTP` object in `providerBooking` schema:

```javascript
resendCount: {
  type: Number,
  default: 0,
}
```

### Updated Method

Enhanced `generateServiceOTP()` method to:

- Track resend count automatically
- Increment count for subsequent calls
- Maintain backward compatibility

## Security Features

- **Rate Limiting**: 2-minute cooldown between requests
- **Status Validation**: Only works for appropriate booking states
- **Date Validation**: Only works on/after booking date
- **Authorization**: Provider must own the booking

## Usage Flow

1. Provider generates initial OTP: `POST /:bookingId/generate-otp`
2. If user doesn't receive/needs new OTP: `POST /:bookingId/resend-otp`
3. System validates and generates new OTP with incremented count
4. New OTP sent to user's email with fresh 30-minute expiration
5. User can use the latest OTP to start service

## Benefits

- **User Experience**: Reduces friction when OTP is lost/expired
- **Provider Efficiency**: No need to contact support for OTP issues
- **Audit Trail**: Tracks resend frequency for monitoring
- **Automatic**: Handles email sending and database updates transparently
