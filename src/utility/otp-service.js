import crypto from "crypto";

class OTPService {
  /**
   * Generate a 6-digit OTP
   * @returns {string} 6-digit OTP
   */
  generateOTP() {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Generate OTP hash for secure storage
   * @param {string} otp - The OTP to hash
   * @param {string} email - User's email
   * @returns {string} Hashed OTP
   */
  hashOTP(otp, email) {
    const secret = process.env.OTP_SECRET || "default-otp-secret";
    return crypto
      .createHmac("sha256", secret)
      .update(otp + email)
      .digest("hex");
  }

  /**
   * Verify OTP against stored hash
   * @param {string} otp - OTP to verify
   * @param {string} email - User's email
   * @param {string} hashedOTP - Stored OTP hash
   * @returns {boolean} True if OTP is valid
   */
  verifyOTP(otp, email, hashedOTP) {
    const computedHash = this.hashOTP(otp, email);
    return crypto.timingSafeEqual(
      Buffer.from(computedHash, "hex"),
      Buffer.from(hashedOTP, "hex")
    );
  }

  /**
   * Check if OTP has expired
   * @param {Date} otpCreatedAt - When OTP was created
   * @param {number} expiryMinutes - Expiry time in minutes (default: 10)
   * @returns {boolean} True if OTP has expired
   */
  isOTPExpired(otpCreatedAt, expiryMinutes = 10) {
    const now = new Date();
    const expiryTime = new Date(
      otpCreatedAt.getTime() + expiryMinutes * 60 * 1000
    );
    return now > expiryTime;
  }

  /**
   * Generate OTP data for storage
   * @param {string} email - User's email
   * @returns {Object} OTP data with hash and expiry
   */
  generateOTPData(email) {
    const otp = this.generateOTP();
    const hashedOTP = this.hashOTP(otp, email);
    const otpCreatedAt = new Date();
    const otpExpiresAt = new Date(otpCreatedAt.getTime() + 10 * 60 * 1000); // 10 minutes

    return {
      otp, // Plain OTP for sending email (don't store this)
      hashedOTP, // Store this in database
      otpCreatedAt,
      otpExpiresAt,
    };
  }

  /**
   * Validate OTP attempt with rate limiting data
   * @param {number} attempts - Current attempt count
   * @param {Date} lastAttempt - Last attempt timestamp
   * @param {number} maxAttempts - Maximum allowed attempts (default: 5)
   * @param {number} lockoutMinutes - Lockout duration in minutes (default: 15)
   * @returns {Object} Validation result
   */
  validateAttemptRate(
    attempts = 0,
    lastAttempt = null,
    maxAttempts = 5,
    lockoutMinutes = 15
  ) {
    const now = new Date();

    // Check if account is locked
    if (attempts >= maxAttempts && lastAttempt) {
      const lockoutTime = new Date(
        lastAttempt.getTime() + lockoutMinutes * 60 * 1000
      );
      if (now < lockoutTime) {
        const remainingMinutes = Math.ceil((lockoutTime - now) / (60 * 1000));
        return {
          allowed: false,
          locked: true,
          remainingMinutes,
          message: `Too many failed attempts. Try again in ${remainingMinutes} minutes.`,
        };
      } else {
        // Lockout period has expired, reset attempts
        return {
          allowed: true,
          locked: false,
          resetAttempts: true,
          message: "Lockout period expired. You can try again.",
        };
      }
    }

    // Check if approaching rate limit
    if (attempts >= maxAttempts - 1) {
      return {
        allowed: true,
        locked: false,
        warning: true,
        remainingAttempts: maxAttempts - attempts,
        message: `Warning: ${maxAttempts - attempts} attempts remaining before lockout.`,
      };
    }

    return {
      allowed: true,
      locked: false,
      remainingAttempts: maxAttempts - attempts,
    };
  }

  /**
   * Clean expired OTP data
   * @param {Date} otpCreatedAt - When OTP was created
   * @param {number} expiryMinutes - Expiry time in minutes
   * @returns {boolean} True if should clean OTP data
   */
  shouldCleanOTPData(otpCreatedAt, expiryMinutes = 10) {
    if (!otpCreatedAt) return false;
    return this.isOTPExpired(otpCreatedAt, expiryMinutes);
  }
}

export default new OTPService();
