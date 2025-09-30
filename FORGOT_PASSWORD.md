# 🔐 Forgot Password with OTP Email Verification - Improved UX

A comprehensive forgot password system with secure OTP email verification, rate limiting, and **improved user experience** with simplified OTP verification.

## ✨ Features

### 🛡️ **Security Features**

- **OTP Generation**: Cryptographically secure 6-digit OTPs
- **Hash Storage**: OTPs are hashed with HMAC-SHA256 before database storage
- **Rate Limiting**: Maximum 5 attempts per 15-minute window
- **Auto Expiry**: OTPs expire after 10 minutes
- **Token-Based Reset**: JWT tokens for password reset authorization
- **Account Lockout**: Temporary lockout after repeated failures

### 📧 **Email System**

- **Beautiful HTML Emails**: Professional responsive email templates
- **OTP Delivery**: Secure OTP delivery with clear instructions
- **Confirmation Emails**: Password reset success notifications
- **Fallback Text**: Plain text versions for all emails

### 🎯 **Improved User Experience**

- **Step 1**: User provides email → Receives OTP via email
- **Step 2**: User provides **ONLY OTP** (no need to re-enter email!)
- **Step 3**: User resets password with received token

**Key UX Improvement**: The verify OTP endpoint now only requires the OTP code. The system automatically finds the corresponding email by searching through active OTP records, eliminating the need for users to provide their email twice.

### 🔄 **Multi-Step Process**

1. **Request OTP** → Email verification (user provides email)
2. **Verify OTP** → Receive reset token (user provides ONLY OTP)
3. **Reset Password** → Complete the process (user provides token + new password)

## 🚀 API Endpoints

### 1. Request Password Reset OTP

```
POST /api/auth/forgot-password
```

**Request Body:**

```json
{
  "email": "user@example.com"
}
```

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "email": "user@example.com",
    "expiresIn": "10 minutes",
    "message": "OTP sent successfully"
  },
  "message": "Password reset OTP sent to your email",
  "success": true
}
```

**Response (Rate Limited):**

```json
{
  "statusCode": 429,
  "message": "Too many failed attempts. Try again in 12 minutes.",
  "success": false
}
```

### 2. Verify OTP (Improved UX - OTP Only!)

```
POST /api/auth/verify-reset-otp
```

**Request Body (IMPROVED - Only OTP required!):**

```json
{
  "otp": "123456"
}
```

> **🎯 UX Improvement**: No need to provide email again! The system automatically finds the corresponding user by searching through active OTP records.

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "resetToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "15 minutes",
    "message": "OTP verified successfully"
  },
  "message": "OTP verified. You can now reset your password.",
  "success": true
}
```

**Response (Invalid OTP):**

```json
{
  "statusCode": 400,
  "message": "Invalid or expired OTP",
  "success": false
}
```

**Response (Rate Limited):**

```json
{
  "statusCode": 429,
  "message": "Too many attempts. Please wait 15 minutes before trying again.",
  "success": false
}
```

### 3. Reset Password (Bearer Token Authentication)

```
POST /api/auth/reset-password
```

**Headers:**

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**

```json
{
  "newPassword": "newSecurePassword123",
  "confirmPassword": "newSecurePassword123"
}
```

> **🔐 Security Improvement**: Reset token is now sent via Authorization header instead of request body, following REST API best practices.

**Response (Success):**

```json
{
  "statusCode": 200,
  "data": {
    "message": "Password reset successful"
  },
  "message": "Password has been reset successfully. Please login with your new password.",
  "success": true
}
```

## ⚙️ Configuration

### Environment Variables

Add these to your `.env` file:

```bash
# Email Configuration
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
EMAIL_FROM=noreply@dalilarehan.com

# JWT Secrets
ACCESS_TOKEN_SECRET=your_super_secret_access_token
REFRESH_TOKEN_SECRET=your_super_secret_refresh_token
RESET_TOKEN_SECRET=your_super_secret_reset_token

# OTP Security
OTP_SECRET=your_super_secret_otp_key
```

### Email Service Setup

#### Gmail Configuration

1. Enable 2-Factor Authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate password for "Mail"
   - Use this password in `EMAIL_PASSWORD`

#### Other Email Services

```bash
# For Outlook/Hotmail
EMAIL_SERVICE=outlook

# For Yahoo
EMAIL_SERVICE=yahoo

# For custom SMTP
EMAIL_SERVICE=smtp
SMTP_HOST=your-smtp-host.com
SMTP_PORT=587
SMTP_SECURE=false
```

## 🔧 Installation

### 1. Install Dependencies

```bash
npm install nodemailer
```

### 2. Database Schema

The user models automatically include OTP fields:

```javascript
{
  resetPasswordOTP: String,           // Hashed OTP
  resetPasswordOTPCreatedAt: Date,    // OTP creation time
  resetPasswordOTPAttempts: Number,   // Failed attempt count
  resetPasswordOTPLastAttempt: Date   // Last attempt timestamp
}
```

### 3. Import and Use

```javascript
import {
  forgotPassword,
  verifyResetOTP,
  resetPassword,
} from "./auth.controller.js";
```

## 🛠️ Utility Services

### OTP Service (`src/utility/otp-service.js`)

- `generateOTP()` - Generate 6-digit OTP
- `hashOTP(otp, email)` - Create secure hash
- `verifyOTP(otp, email, hash)` - Verify OTP
- `isOTPExpired(timestamp)` - Check expiry
- `validateAttemptRate()` - Rate limiting logic

### Email Service (`src/utility/email-service.js`)

- `sendOTPEmail(email, otp, userName)` - Send OTP
- `sendPasswordResetConfirmation(email, userName)` - Confirmation

## 🔒 Security Measures

### 1. **OTP Security**

- Cryptographically secure generation
- HMAC-SHA256 hashing with email salt
- Timing-safe comparison for verification
- No plain-text storage

### 2. **Rate Limiting**

- Maximum 5 OTP verification attempts
- 15-minute lockout after failed attempts
- Progressive warnings before lockout
- Automatic lockout expiry

### 3. **Token Security**

- JWT tokens for password reset authorization
- 15-minute expiry for reset tokens
- Purpose-specific token validation
- Token invalidation after use

### 4. **Email Protection**

- OTP expiry clearly communicated
- Security warnings in emails
- Professional templates prevent phishing
- Clear action instructions

## 🧪 Testing

### Run Tests

```bash
# All tests
npm test

# Forgot password specific tests
npm test forgot-password.integration.spec.js
npm test otp-service.spec.js

# With coverage
npm test -- --coverage
```

### Test Coverage

- ✅ OTP generation and validation
- ✅ Rate limiting scenarios
- ✅ Email service mocking
- ✅ Database operations
- ✅ Security edge cases
- ✅ Complete workflows

## 📱 Frontend Integration

### Complete Workflow Example

```javascript
// 1. Request OTP
const requestOTP = async (email) => {
  const response = await fetch("/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return await response.json();
};

// 2. Verify OTP
const verifyOTP = async (email, otp) => {
  const response = await fetch("/api/auth/verify-reset-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  });
  return await response.json();
};

// 3. Reset Password
const resetPassword = async (resetToken, newPassword, confirmPassword) => {
  const response = await fetch("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resetToken, newPassword, confirmPassword }),
  });
  return await response.json();
};
```

### Error Handling

```javascript
try {
  const result = await requestOTP(email);
  if (!result.success) {
    // Handle specific errors
    if (result.statusCode === 429) {
      showMessage("Too many attempts. Please wait before trying again.");
    } else if (result.statusCode === 404) {
      showMessage("Email not found. Please check your email address.");
    }
  }
} catch (error) {
  showMessage("Network error. Please try again.");
}
```

## 🚨 Error Codes

| Code | Description                  | Action                   |
| ---- | ---------------------------- | ------------------------ |
| 400  | Missing fields / Invalid OTP | Check input validation   |
| 404  | Email not found              | Verify email exists      |
| 429  | Rate limited                 | Wait for lockout expiry  |
| 401  | Invalid/expired token        | Request new OTP          |
| 500  | Server/email error           | Retry or contact support |

## 📋 Best Practices

### 1. **User Experience**

- Clear error messages with remaining attempts
- Progress indicators for multi-step process
- Email delivery confirmation
- Helpful troubleshooting tips

### 2. **Security**

- Always validate input on both client and server
- Use HTTPS in production
- Log security events for monitoring
- Regular security audits

### 3. **Monitoring**

- Track OTP request rates
- Monitor failed verification attempts
- Alert on unusual patterns
- Email delivery status monitoring

## 🔄 Workflow Diagram

```
[User] → [Request OTP] → [Email Service] → [User Email]
  ↓
[User] → [Verify OTP] → [JWT Token] → [Reset Password]
  ↓
[Password Updated] → [Confirmation Email] → [Login with New Password]
```

## 🎯 Production Checklist

- [ ] Configure email service credentials
- [ ] Set up proper JWT secrets
- [ ] Enable HTTPS
- [ ] Configure rate limiting
- [ ] Set up email monitoring
- [ ] Test email delivery
- [ ] Implement logging
- [ ] Set up error tracking
- [ ] Configure backup email service
- [ ] Document troubleshooting procedures

Perfect for secure, user-friendly password recovery! 🚀
