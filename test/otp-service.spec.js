import { describe, expect, it } from "@jest/globals";
import otpService from "../src/utility/otp-service.js";

describe("OTP Service", () => {
  describe("generateOTP", () => {
    it("should generate a 6-digit OTP", () => {
      const otp = otpService.generateOTP();
      expect(otp).toMatch(/^\d{6}$/);
      expect(otp.length).toBe(6);
    });

    it("should generate different OTPs on multiple calls", () => {
      const otp1 = otpService.generateOTP();
      const otp2 = otpService.generateOTP();

      // While technically possible, the probability of getting the same OTP twice is very low
      expect(otp1).not.toBe(otp2);
    });
  });

  describe("hashOTP", () => {
    it("should generate a consistent hash for the same OTP and email", () => {
      const otp = "123456";
      const email = "test@example.com";

      const hash1 = otpService.hashOTP(otp, email);
      const hash2 = otpService.hashOTP(otp, email);

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex hash
    });

    it("should generate different hashes for different emails", () => {
      const otp = "123456";
      const email1 = "test1@example.com";
      const email2 = "test2@example.com";

      const hash1 = otpService.hashOTP(otp, email1);
      const hash2 = otpService.hashOTP(otp, email2);

      expect(hash1).not.toBe(hash2);
    });

    it("should generate different hashes for different OTPs", () => {
      const email = "test@example.com";
      const otp1 = "123456";
      const otp2 = "654321";

      const hash1 = otpService.hashOTP(otp1, email);
      const hash2 = otpService.hashOTP(otp2, email);

      expect(hash1).not.toBe(hash2);
    });
  });

  describe("verifyOTP", () => {
    it("should verify correct OTP", () => {
      const otp = "123456";
      const email = "test@example.com";
      const hashedOTP = otpService.hashOTP(otp, email);

      const isValid = otpService.verifyOTP(otp, email, hashedOTP);
      expect(isValid).toBe(true);
    });

    it("should reject incorrect OTP", () => {
      const correctOTP = "123456";
      const incorrectOTP = "654321";
      const email = "test@example.com";
      const hashedOTP = otpService.hashOTP(correctOTP, email);

      const isValid = otpService.verifyOTP(incorrectOTP, email, hashedOTP);
      expect(isValid).toBe(false);
    });

    it("should reject OTP with wrong email", () => {
      const otp = "123456";
      const correctEmail = "test@example.com";
      const wrongEmail = "wrong@example.com";
      const hashedOTP = otpService.hashOTP(otp, correctEmail);

      const isValid = otpService.verifyOTP(otp, wrongEmail, hashedOTP);
      expect(isValid).toBe(false);
    });
  });

  describe("isOTPExpired", () => {
    it("should return false for recent OTP", () => {
      const now = new Date();
      const isExpired = otpService.isOTPExpired(now, 10);
      expect(isExpired).toBe(false);
    });

    it("should return true for expired OTP", () => {
      const elevenMinutesAgo = new Date(Date.now() - 11 * 60 * 1000);
      const isExpired = otpService.isOTPExpired(elevenMinutesAgo, 10);
      expect(isExpired).toBe(true);
    });

    it("should use default expiry of 10 minutes", () => {
      const elevenMinutesAgo = new Date(Date.now() - 11 * 60 * 1000);
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

      expect(otpService.isOTPExpired(elevenMinutesAgo)).toBe(true);
      expect(otpService.isOTPExpired(fiveMinutesAgo)).toBe(false);
    });

    it("should handle custom expiry times", () => {
      const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);

      expect(otpService.isOTPExpired(sixMinutesAgo, 5)).toBe(true);
      expect(otpService.isOTPExpired(sixMinutesAgo, 10)).toBe(false);
    });
  });

  describe("generateOTPData", () => {
    it("should generate complete OTP data", () => {
      const email = "test@example.com";
      const otpData = otpService.generateOTPData(email);

      expect(otpData.otp).toMatch(/^\d{6}$/);
      expect(otpData.hashedOTP).toMatch(/^[a-f0-9]{64}$/);
      expect(otpData.otpCreatedAt).toBeInstanceOf(Date);
      expect(otpData.otpExpiresAt).toBeInstanceOf(Date);

      // Verify expiry is 10 minutes from creation
      const expectedExpiry = new Date(
        otpData.otpCreatedAt.getTime() + 10 * 60 * 1000
      );
      expect(otpData.otpExpiresAt.getTime()).toBe(expectedExpiry.getTime());

      // Verify hash matches OTP
      const isValid = otpService.verifyOTP(
        otpData.otp,
        email,
        otpData.hashedOTP
      );
      expect(isValid).toBe(true);
    });
  });

  describe("validateAttemptRate", () => {
    it("should allow attempts under the limit", () => {
      const result = otpService.validateAttemptRate(3, null, 5, 15);

      expect(result.allowed).toBe(true);
      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(2);
    });

    it("should warn when approaching rate limit", () => {
      const result = otpService.validateAttemptRate(4, null, 5, 15);

      expect(result.allowed).toBe(true);
      expect(result.locked).toBe(false);
      expect(result.warning).toBe(true);
      expect(result.remainingAttempts).toBe(1);
      expect(result.message).toContain("Warning");
    });

    it("should lock account after max attempts", () => {
      const now = new Date();
      const result = otpService.validateAttemptRate(5, now, 5, 15);

      expect(result.allowed).toBe(false);
      expect(result.locked).toBe(true);
      expect(result.remainingMinutes).toBe(15);
      expect(result.message).toContain("Too many failed attempts");
    });

    it("should unlock account after lockout period", () => {
      const sixteenMinutesAgo = new Date(Date.now() - 16 * 60 * 1000);
      const result = otpService.validateAttemptRate(
        5,
        sixteenMinutesAgo,
        5,
        15
      );

      expect(result.allowed).toBe(true);
      expect(result.locked).toBe(false);
      expect(result.resetAttempts).toBe(true);
      expect(result.message).toContain("Lockout period expired");
    });
  });

  describe("shouldCleanOTPData", () => {
    it("should return true for expired OTP", () => {
      const elevenMinutesAgo = new Date(Date.now() - 11 * 60 * 1000);
      const shouldClean = otpService.shouldCleanOTPData(elevenMinutesAgo);
      expect(shouldClean).toBe(true);
    });

    it("should return false for valid OTP", () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const shouldClean = otpService.shouldCleanOTPData(fiveMinutesAgo);
      expect(shouldClean).toBe(false);
    });

    it("should return false for null/undefined timestamps", () => {
      expect(otpService.shouldCleanOTPData(null)).toBe(false);
      expect(otpService.shouldCleanOTPData(undefined)).toBe(false);
    });
  });
});
