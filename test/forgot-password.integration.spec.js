import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import mongoose from "mongoose";
import PasswordReset from "../src/auth/schema/password-reset.model.js";
import Provider from "../src/users/schema/provider.model.js";
import User from "../src/users/schema/user.model.js";

// Mock email service
jest.mock("../src/utility/email-service.js", () => ({
  default: {
    sendOTPEmail: jest
      .fn()
      .mockResolvedValue({ success: true, messageId: "test-message-id" }),
    sendPasswordResetConfirmation: jest
      .fn()
      .mockResolvedValue({ success: true, messageId: "test-message-id" }),
  },
}));

// Mock OTP service
jest.mock("../src/utility/otp-service.js", () => ({
  default: {
    generateOTPData: jest.fn().mockReturnValue({
      otp: "123456",
      hashedOTP: "hashed-otp-123456",
      otpCreatedAt: new Date(),
      otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    }),
    verifyOTP: jest.fn().mockReturnValue(true),
    isOTPExpired: jest.fn().mockReturnValue(false),
    validateAttemptRate: jest.fn().mockReturnValue({
      allowed: true,
      locked: false,
      remainingAttempts: 5,
    }),
    shouldCleanOTPData: jest.fn().mockReturnValue(false),
  },
}));

describe("Forgot Password Integration Tests", () => {
  beforeEach(async () => {
    // Connect to test database
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(
        process.env.MONGODB_URI_TEST ||
          "mongodb://localhost:27017/dalilarehan-test"
      );
    }

    // Clean test data
    await User.deleteMany({});
    await Provider.deleteMany({});
    await PasswordReset.deleteMany({});
  });

  afterEach(async () => {
    // Clean up after tests
    await User.deleteMany({});
    await Provider.deleteMany({});
    await PasswordReset.deleteMany({});

    // Reset mocks
    jest.clearAllMocks();
  });

  describe("PasswordReset Model", () => {
    it("should create a password reset record", async () => {
      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        isUsed: false,
      });

      const savedReset = await passwordReset.save();

      expect(savedReset.email).toBe("test@example.com");
      expect(savedReset.hashedOTP).toBe("hashed-otp-123456");
      expect(savedReset.attempts).toBe(0);
      expect(savedReset.isUsed).toBe(false);
      expect(savedReset.otpCreatedAt).toBeInstanceOf(Date);
      expect(savedReset.otpExpiresAt).toBeInstanceOf(Date);
    });

    it("should find active OTP for email", async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);

      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: futureDate,
        attempts: 0,
        isUsed: false,
      });

      await passwordReset.save();

      const activeOTP = await PasswordReset.findActiveOTP("test@example.com");
      expect(activeOTP).not.toBeNull();
      expect(activeOTP.email).toBe("test@example.com");
      expect(activeOTP.isUsed).toBe(false);
    });

    it("should not find expired OTP", async () => {
      const pastDate = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago

      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: pastDate,
        attempts: 0,
        isUsed: false,
      });

      await passwordReset.save();

      const activeOTP = await PasswordReset.findActiveOTP("test@example.com");
      expect(activeOTP).toBeNull();
    });

    it("should not find used OTP", async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);

      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: futureDate,
        attempts: 0,
        isUsed: true, // Already used
      });

      await passwordReset.save();

      const activeOTP = await PasswordReset.findActiveOTP("test@example.com");
      expect(activeOTP).toBeNull();
    });

    it("should clean expired OTPs", async () => {
      const pastDate = new Date(Date.now() - 10 * 60 * 1000);
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);

      // Create expired OTP
      const expiredReset = new PasswordReset({
        email: "expired@example.com",
        hashedOTP: "expired-otp",
        otpCreatedAt: new Date(),
        otpExpiresAt: pastDate,
        attempts: 0,
        isUsed: false,
      });

      // Create used OTP
      const usedReset = new PasswordReset({
        email: "used@example.com",
        hashedOTP: "used-otp",
        otpCreatedAt: new Date(),
        otpExpiresAt: futureDate,
        attempts: 0,
        isUsed: true,
      });

      // Create active OTP
      const activeReset = new PasswordReset({
        email: "active@example.com",
        hashedOTP: "active-otp",
        otpCreatedAt: new Date(),
        otpExpiresAt: futureDate,
        attempts: 0,
        isUsed: false,
      });

      await expiredReset.save();
      await usedReset.save();
      await activeReset.save();

      // Clean expired and used OTPs
      await PasswordReset.cleanExpiredOTPs();

      // Check results
      const remaining = await PasswordReset.find({});
      expect(remaining).toHaveLength(1);
      expect(remaining[0].email).toBe("active@example.com");
    });
  });

  describe("Password Reset Workflow", () => {
    let testUser;

    beforeEach(async () => {
      testUser = new User({
        firstName: "Test",
        lastName: "User",
        fullname: "Test User",
        email: "test@example.com",
        mobile: "0612345678",
        password: "password123",
        avatar: "",
        role: "user",
      });

      await testUser.save();
    });

    it("should simulate forgot password request", async () => {
      // Simulate OTP generation and storage
      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        isUsed: false,
      });

      const savedReset = await passwordReset.save();
      expect(savedReset.email).toBe("test@example.com");
      expect(savedReset.hashedOTP).toBe("hashed-otp-123456");
      expect(savedReset.isUsed).toBe(false);
    });

    it("should simulate OTP verification success", async () => {
      // Set up password reset record
      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 1,
        isUsed: false,
      });

      await passwordReset.save();

      // Simulate successful verification (mark as used)
      passwordReset.isUsed = true;
      const verifiedReset = await passwordReset.save();

      expect(verifiedReset.isUsed).toBe(true);

      // Verify that findActiveOTP doesn't return used OTP
      const activeOTP = await PasswordReset.findActiveOTP("test@example.com");
      expect(activeOTP).toBeNull();
    });

    it("should simulate OTP verification failure (increment attempts)", async () => {
      // Set up password reset record
      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 2,
        isUsed: false,
      });

      await passwordReset.save();

      // Simulate failed verification (increment attempts)
      passwordReset.attempts = 3;
      passwordReset.lastAttempt = new Date();

      const failedReset = await passwordReset.save();

      expect(failedReset.attempts).toBe(3);
      expect(failedReset.lastAttempt).toBeInstanceOf(Date);
      expect(failedReset.isUsed).toBe(false);
    });

    it("should simulate password reset success", async () => {
      const originalPassword = testUser.password;

      // Simulate password reset
      testUser.password = "newpassword123";
      testUser.refreshToken = undefined; // Invalidate refresh tokens

      const resetUser = await testUser.save();

      expect(resetUser.password).not.toBe(originalPassword);
      expect(resetUser.refreshToken).toBeUndefined();
    });
  });

  describe("Rate Limiting Simulation", () => {
    it("should simulate progressive attempt failures", async () => {
      const passwordReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "hashed-otp-123456",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        isUsed: false,
      });

      await passwordReset.save();

      // Simulate multiple failed attempts
      for (let i = 1; i <= 5; i++) {
        passwordReset.attempts = i;
        passwordReset.lastAttempt = new Date();
        await passwordReset.save();

        expect(passwordReset.attempts).toBe(i);
      }

      // User should now be locked out
      expect(passwordReset.attempts).toBe(5);
      expect(passwordReset.lastAttempt).toBeInstanceOf(Date);
    });

    it("should simulate multiple OTP requests for same email", async () => {
      // Create first OTP
      const firstReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "first-otp",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        isUsed: false,
      });

      await firstReset.save();

      // Simulate new OTP request (delete old and create new)
      await PasswordReset.deleteMany({ email: "test@example.com" });

      const secondReset = new PasswordReset({
        email: "test@example.com",
        hashedOTP: "second-otp",
        otpCreatedAt: new Date(),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        isUsed: false,
      });

      await secondReset.save();

      // Should only have the new OTP
      const resets = await PasswordReset.find({ email: "test@example.com" });
      expect(resets).toHaveLength(1);
      expect(resets[0].hashedOTP).toBe("second-otp");
    });
  });
});
