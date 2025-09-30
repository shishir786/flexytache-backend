# Architectural Improvement: Separated OTP Management

## Overview

This document explains the architectural improvement made to separate OTP (One-Time Password) management from the user models into a dedicated collection.

## Problem

Previously, OTP fields were stored directly in the User and Provider models:

- `resetPasswordOTP`
- `resetPasswordOTPCreatedAt`
- `resetPasswordOTPAttempts`
- `resetPasswordOTPLastAttempt`

This approach had several issues:

1. **Data Pollution**: Temporary OTP data was mixed with persistent user data
2. **Schema Bloat**: User models contained fields that were only used temporarily
3. **Cleanup Complexity**: No automatic cleanup of expired OTP data
4. **Poor Separation of Concerns**: Authentication logic mixed with user data

## Solution

Created a dedicated `PasswordReset` model with the following features:

### 1. Dedicated Schema (`password-reset.model.js`)

```javascript
const passwordResetSchema = new Schema({
  email: { type: String, required: true, index: true },
  hashedOTP: { type: String, required: true },
  otpCreatedAt: { type: Date, default: Date.now },
  otpExpiresAt: { type: Date, required: true, index: true },
  attempts: { type: Number, default: 0 },
  lastAttempt: { type: Date },
  isUsed: { type: Boolean, default: false },
});
```

### 2. Automatic Cleanup with TTL Index

```javascript
// Automatically delete expired documents
passwordResetSchema.index({ otpExpiresAt: 1 }, { expireAfterSeconds: 0 });
```

### 3. Convenient Static Methods

```javascript
// Find active (unused, non-expired) OTP for email
static async findActiveOTP(email)

// Clean up expired and used OTPs
static async cleanExpiredOTPs()
```

## Benefits

### 1. Clean Architecture

- User models now contain only persistent user data
- OTP management is completely separated
- Clear separation of concerns

### 2. Automatic Cleanup

- MongoDB TTL indexes automatically delete expired documents
- No manual cleanup required
- Database stays clean

### 3. Better Performance

- Indexes on `email` and `otpExpiresAt` for fast queries
- No scanning of user collections for OTP operations

### 4. Enhanced Security

- OTP data automatically expires and is deleted
- Cannot accidentally persist OTP data in user records
- Clear audit trail of OTP attempts

## Implementation Details

### Forgot Password Flow

1. **Request Reset**: Create new `PasswordReset` document with hashed OTP
2. **Send Email**: Send OTP to user's email
3. **Verify OTP**: Check against `PasswordReset` collection
4. **Generate Token**: On success, mark OTP as used and generate reset token
5. **Reset Password**: Use token to allow password change
6. **Cleanup**: TTL index automatically removes expired records

### Rate Limiting

- Track attempts in `PasswordReset` document
- Lock out after 5 failed attempts
- 15-minute lockout period

### Data Flow

```
User requests reset → PasswordReset document created → Email sent
User enters OTP → PasswordReset document verified → Reset token generated
User resets password → PasswordReset marked as used → Process complete
TTL index → Automatic cleanup of expired/used documents
```

## Database Operations

### Before (User Model)

```javascript
// Update user with OTP data
user.resetPasswordOTP = hashedOTP;
user.resetPasswordOTPCreatedAt = new Date();
await user.save();

// Verify OTP
const user = await User.findOne({ email });
if (user.resetPasswordOTP === hashedOTP) { ... }

// Cleanup (manual)
user.resetPasswordOTP = undefined;
user.resetPasswordOTPCreatedAt = undefined;
await user.save();
```

### After (PasswordReset Model)

```javascript
// Create OTP record
const passwordReset = new PasswordReset({
  email,
  hashedOTP,
  otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000)
});
await passwordReset.save();

// Verify OTP
const passwordReset = await PasswordReset.findActiveOTP(email);
if (passwordReset && verifyOTP(otp, passwordReset.hashedOTP)) { ... }

// Cleanup (automatic via TTL index)
passwordReset.isUsed = true;
await passwordReset.save();
// Document will be automatically deleted when it expires
```

## Migration Notes

### Updated Files

1. **New**: `src/auth/schema/password-reset.model.js`
2. **Modified**: `src/auth/auth.controller.js` - Updated forgot password functions
3. **Modified**: `src/users/schema/baseUser.model.js` - Removed OTP fields
4. **Modified**: `test/forgot-password.integration.spec.js` - Updated tests

### Breaking Changes

- User and Provider models no longer have OTP fields
- Forgot password API behavior remains the same (no client changes needed)
- Internal implementation completely changed

## Conclusion

This architectural improvement provides:

- ✅ **Cleaner data models** with proper separation of concerns
- ✅ **Automatic cleanup** of temporary data
- ✅ **Better performance** with dedicated indexes
- ✅ **Enhanced security** with automatic expiration
- ✅ **Maintainable code** with clear responsibilities

The system now follows best practices for handling temporary authentication data while maintaining the same external API behavior.
