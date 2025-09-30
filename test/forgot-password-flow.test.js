const request = require("supertest");
const { app } = require("../src/app");
const { User } = require("../src/users/schema/user.model");
const { PasswordReset } = require("../src/auth/schema/password-reset.model");
const bcrypt = require("bcryptjs");

describe("Improved Forgot Password Flow - OTP Only Verification", () => {
  let testUser;
  let testOTP;

  beforeEach(async () => {
    // Create test user
    const hashedPassword = await bcrypt.hash("testPassword123", 10);
    testUser = await User.create({
      firstName: "Test",
      lastName: "User",
      email: "testuser@example.com",
      password: hashedPassword,
      role: "user",
      mobile: "+33123456789",
      address: "123 Test Street",
      isEmailVerified: true,
    });
  });

  afterEach(async () => {
    // Clean up
    await User.deleteMany({});
    await PasswordReset.deleteMany({});
  });

  describe("POST /api/v1/auth/verify-reset-otp - OTP Only Verification", () => {
    beforeEach(async () => {
      // First request forgot password to get OTP
      const forgotResponse = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({
          email: testUser.email,
        });

      expect(forgotResponse.status).toBe(200);

      // For testing, get the OTP from the response (email service disabled in test)
      if (forgotResponse.body.data.testOTP) {
        testOTP = forgotResponse.body.data.testOTP;
      }
    });

    it("should verify OTP with only OTP parameter (no email required)", async () => {
      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: testOTP, // Only OTP, no email
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.resetToken).toBeDefined();
      expect(response.body.data.expiresIn).toBe("15 minutes");
      expect(response.body.data.message).toBe("OTP verified successfully");
    });

    it("should fail with missing OTP", async () => {
      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({}); // No OTP provided

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("OTP is required");
    });

    it("should fail with invalid OTP", async () => {
      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: "123456", // Wrong OTP
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid or expired OTP");
    });

    it("should fail with expired OTP", async () => {
      // Manually create an expired OTP
      const expiredReset = await PasswordReset.create({
        email: testUser.email,
        hashedOTP: "somehashedotp",
        otpExpiresAt: new Date(Date.now() - 1000), // Already expired
        attempts: 0,
        isUsed: false,
      });

      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: "123456",
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid or expired OTP");
    });

    it("should fail with already used OTP", async () => {
      // First use the OTP
      await request(app).post("/api/v1/auth/verify-reset-otp").send({
        otp: testOTP,
      });

      // Try to use it again
      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: testOTP,
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid or expired OTP");
    });

    it("should handle rate limiting after multiple failed attempts", async () => {
      const invalidOTP = "000000";

      // Make multiple failed attempts
      for (let i = 0; i < 5; i++) {
        await request(app).post("/api/v1/auth/verify-reset-otp").send({
          otp: invalidOTP,
        });
      }

      // The 6th attempt should be rate limited
      const response = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: invalidOTP,
        });

      expect(response.status).toBe(429);
      expect(response.body.message).toContain("Too many attempts");
    });
  });

  describe("POST /api/v1/auth/reset-password - Bearer Token Authentication", () => {
    let resetToken;

    beforeEach(async () => {
      // Get a valid reset token by completing the OTP flow
      const forgotResponse = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({ email: testUser.email });

      const testOTP = forgotResponse.body.data.testOTP;

      const verifyResponse = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({ otp: testOTP });

      resetToken = verifyResponse.body.data.resetToken;
    });

    it("should reset password with valid Bearer token", async () => {
      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .set("Authorization", `Bearer ${resetToken}`)
        .send({
          newPassword: "newPassword123",
          confirmPassword: "newPassword123",
        });

      expect(response.status).toBe(200);
      expect(response.body.data.message).toBe("Password reset successful");
    });

    it("should fail without Authorization header", async () => {
      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({
          newPassword: "newPassword123",
          confirmPassword: "newPassword123",
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Reset token is required in Authorization header"
      );
    });

    it("should fail with invalid Bearer format", async () => {
      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .set("Authorization", "InvalidFormat")
        .send({
          newPassword: "newPassword123",
          confirmPassword: "newPassword123",
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(
        "Reset token is required in Authorization header"
      );
    });

    it("should fail with invalid token", async () => {
      const response = await request(app)
        .post("/api/v1/auth/reset-password")
        .set("Authorization", "Bearer invalidtoken")
        .send({
          newPassword: "newPassword123",
          confirmPassword: "newPassword123",
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid or expired reset token");
    });
  });

  describe("Complete Flow Test - Forgot Password with OTP-Only Verification", () => {
    it("should complete the entire forgot password flow with improved UX", async () => {
      // Step 1: Request forgot password (user provides email)
      const forgotResponse = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({
          email: testUser.email,
        });

      expect(forgotResponse.status).toBe(200);
      const otp = forgotResponse.body.data.testOTP;

      // Step 2: Verify OTP (user provides ONLY OTP, no email needed)
      const verifyResponse = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .send({
          otp: otp, // Only OTP required!
        });

      expect(verifyResponse.status).toBe(200);
      const resetToken = verifyResponse.body.data.resetToken;

      // Step 3: Reset password using the token via Bearer header
      const resetResponse = await request(app)
        .post("/api/v1/auth/reset-password")
        .set("Authorization", `Bearer ${resetToken}`)
        .send({
          newPassword: "newPassword123",
          confirmPassword: "newPassword123",
        });

      expect(resetResponse.status).toBe(200);
      expect(resetResponse.body.data.message).toBe(
        "Password reset successfully"
      );

      // Step 4: Verify user can login with new password
      const loginResponse = await request(app).post("/api/v1/auth/login").send({
        email: testUser.email,
        password: "newPassword123",
      });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body.data.user.email).toBe(testUser.email);
    });
  });
});
