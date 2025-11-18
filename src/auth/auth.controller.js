import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import emailService from "../utility/email-service.js";
import { saveToLocal } from "../utility/local-storage.js";

// Test email configuration
const testEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email address is required for testing");
  }

  // Test connection first
  const connectionTest = await emailService.testConnection();
  if (!connectionTest.success) {
    throw new apiError(
      500,
      `Email service not configured properly: ${connectionTest.error}`
    );
  }

  // Send test email
  const emailTest = await emailService.sendTestEmail(email);
  if (!emailTest.success) {
    throw new apiError(500, `Failed to send test email: ${emailTest.error}`);
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { messageId: emailTest.messageId },
        `Test email sent successfully to ${email}`
      )
    );
});

import {
  getMobileSearchQueries,
  isValidFrenchMobile,
  normalizeFrenchMobile,
} from "../utility/mobile-helpers.js";
import {
  combineNames,
  formatUserForResponse,
} from "../utility/name-helpers.js";
import otpService from "../utility/otp-service.js";
import PasswordReset from "./schema/password-reset.model.js";

const generateAccessAndRefreshToken = async (user) => {
  try {
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
  } catch (error) {
    console.error(error);
    throw new apiError(500, "Could not generate tokens");
  }
};

// Register User
const registerUser = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, mobile, password } = req.body;

  if (!firstName || !lastName || !email || !mobile || !password) {
    throw new apiError(400, "All fields are required");
  }

  // Validate French mobile number format
  if (!isValidFrenchMobile(mobile)) {
    throw new apiError(400, "Please provide a valid French mobile number");
  }

  // Normalize mobile number for consistent storage
  const normalizedMobile = normalizeFrenchMobile(mobile);

  // Combine first name and last name
  const fullname = combineNames(firstName, lastName);

  // Check if user already exists with email or mobile (check all mobile formats)
  const mobileQueries = getMobileSearchQueries(normalizedMobile);
  const existedUser = await User.findOne({
    $or: [{ email }, { mobile: { $in: mobileQueries } }],
  });

  if (existedUser) {
    const field = existedUser.email === email ? "email" : "mobile number";
    throw new apiError(409, `User already exists with this ${field}`);
  }

  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  let avatar = null;

  if (avatarLocalPath) {
    avatar = await saveToLocal(avatarLocalPath);
    if (!avatar) {
      throw new apiError(500, "Avatar upload failed");
    }
  }

  const newUser = await User.create({
    firstName,
    lastName,
    fullname,
    email,
    mobile: normalizedMobile,
    password,
    avatar: avatar?.url || "",
    role: "user",
  });

  const createdUser = await User.findById(newUser._id).select(
    "-password -refreshToken"
  );

  if (!createdUser) {
    throw new apiError(500, "User creation failed");
  }

  // Format response with firstName and lastName
  const formattedUser = formatUserForResponse(createdUser);

  return res
    .status(201)
    .json(new apiResponse(201, formattedUser, "User registered successfully"));
});

// Upgrade User to Provider
const upgradeToProvider = asyncHandler(async (req, res) => {
  const userId = req.user._id; // From auth middleware

  // Get existing user
  const existingUser = await User.findById(userId);
  if (!existingUser) {
    throw new apiError(404, "User not found");
  }

  // Check if already a provider
  const existingProvider = await Provider.findOne({
    email: existingUser.email,
  });
  if (existingProvider) {
    throw new apiError(409, "User is already a provider");
  }

  const {
    description,
    hourlyPrice,
    zipCode,
    serviceRadius = 50, // Default 50 km/miles
    city,
    state,
    address,
    location, // new preferred nested location object
  } = req.body;

  // Backwards-compatible validation: accept either a nested `location.zipCode` or legacy `zipCode` field
  const zip = (location && location.zipCode) || zipCode;

  if (!description || !zip || !hourlyPrice) {
    throw new apiError(
      400,
      "Description, zipCode (or location.zipCode), and hourlyPrice are required"
    );
  }

  // Build locationData preferring the nested `location` object when provided
  const locationData =
    location && typeof location === "object"
      ? {
          zipCode: location.zipCode,
          city: location.city || "",
          state: location.state || "",
          address: location.address || "",
        }
      : {
          zipCode,
          city: city || "",
          state: state || "",
          address: address || "",
        };

  // Use transaction to ensure data consistency
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Create provider with existing user data + provider-specific data
    const providerData = {
      // Copy all base user data
      fullname: existingUser.fullname,
      email: existingUser.email,
      mobile: existingUser.mobile,
      password: existingUser.password, // Already hashed - will bypass validation
      avatar: existingUser.avatar,
      isPremiumMember: existingUser.isPremiumMember,
      role: "provider", // Set role to provider

      // Provider-specific fields
      payouts: 0,
      services: [], // Will be populated when they create actual services

      // Basic provider information
      description: description,
      hourlyPrice: parseFloat(hourlyPrice),
      location: locationData,
      serviceRadius: parseInt(serviceRadius),
    };

    // Add timestamps for MongoDB raw insertion
    const now = new Date();
    providerData.createdAt = now;
    providerData.updatedAt = now;

    // Use MongoDB raw collection to completely bypass Mongoose middleware
    const insertResult = await Provider.collection.insertOne(providerData, {
      session,
    });

    if (!insertResult.insertedId) {
      throw new apiError(500, "Failed to create provider");
    }

    // Delete the original User record to prevent duplicate logins
    await User.findByIdAndDelete(existingUser._id, { session });

    // Commit the transaction
    await session.commitTransaction();

    const createdProvider = await Provider.findById(
      insertResult.insertedId
    ).select("-password -refreshToken");

    if (!createdProvider) {
      throw new apiError(500, "Provider creation failed");
    }

    // Format response with firstName and lastName
    const formattedProvider = formatUserForResponse(createdProvider);

    return res
      .status(201)
      .json(
        new apiResponse(
          201,
          formattedProvider,
          "Successfully upgraded to provider"
        )
      );
  } catch (error) {
    // Rollback the transaction on error
    await session.abortTransaction();
    throw error;
  } finally {
    // End the session
    session.endSession();
  }
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email) throw new apiError(400, "Email is required");
  if (!password) throw new apiError(400, "Password is required");

  const searchQuery = { email: email.toLowerCase().trim() };

  let user = await Provider.findOne(searchQuery);
  if (user) {
    await User.findOneAndDelete(searchQuery);
  } else {
    user = await User.findOne(searchQuery);
  }

  if (!user) throw new apiError(404, "User does not exist");

  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) throw new apiError(401, "Invalid credentials");

  const { accessToken, refreshToken } =
    await generateAccessAndRefreshToken(user);

  const formattedUser = formatUserForResponse(user);
  delete formattedUser.password;
  delete formattedUser.refreshToken;

  // 🔥 Cookie age based on your env expiration values
  const accessTokenOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  };

  const refreshTokenOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 10 * 24 * 60 * 60 * 1000, // 10 days
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, accessTokenOptions)
    .cookie("refreshToken", refreshToken, refreshTokenOptions)
    .json(
      new apiResponse(
        200,
        {
          user: formattedUser,
          accessToken,
          refreshToken,
          userType: user.role,
        },
        "User logged in successfully"
      )
    );
});

// Logout
const logout = asyncHandler(async (req, res) => {
  const { userType } = req.user;
  const UserModel = userType === "provider" ? Provider : User;

  await UserModel.findByIdAndUpdate(
    req.user._id,
    {
      $unset: {
        refreshToken: 1,
      },
    },
    {
      new: true,
    }
  );

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  };

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new apiResponse(200, {}, "User logged out successfully"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies.refreshToken || req.body.refreshToken;

  if (!incomingRefreshToken) {
    throw new apiError(401, "Unauthorized request");
  }

  try {
    const decodedToken = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );

    const userType = decodedToken.role || "user";
    const UserModel = userType === "provider" ? Provider : User;
    const user = await UserModel.findById(decodedToken?._id);

    if (!user) throw new apiError(401, "Invalid refresh token");

    if (incomingRefreshToken !== user?.refreshToken) {
      throw new apiError(401, "Refresh token is expired or used");
    }

    // 🔥 Cookie age based on env values
    const accessTokenOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    };

    const refreshTokenOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 10 * 24 * 60 * 60 * 1000, // 10 days
    };

    const { accessToken, refreshToken: newRefreshToken } =
      await generateAccessAndRefreshToken(user);

    return res
      .status(200)
      .cookie("accessToken", accessToken, accessTokenOptions)
      .cookie("refreshToken", newRefreshToken, refreshTokenOptions)
      .json(
        new apiResponse(
          200,
          { accessToken, refreshToken: newRefreshToken },
          "Access token refreshed"
        )
      );
  } catch (error) {
    throw new apiError(401, error?.message || "Invalid refresh token");
  }
});

// Change Password
const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    throw new apiError(400, "Old password and new password are required");
  }

  const userType = req.user.role || "user";
  const UserModel = userType === "provider" ? Provider : User;
  const user = await UserModel.findById(req.user?._id);

  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

  if (!isPasswordCorrect) {
    throw new apiError(400, "Invalid old password");
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Password changed successfully"));
});

// Get Current User
const getCurrentUser = asyncHandler(async (req, res) => {
  const formattedUser = formatUserForResponse(req.user);

  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "User fetched successfully"));
});

// Forgot Password - Send OTP
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email is required");
  }

  // Find user in both collections
  let user = await User.findOne({ email });

  if (!user) {
    user = await Provider.findOne({ email });
  }

  if (!user) {
    throw new apiError(404, "User with this email does not exist");
  }

  await PasswordReset.cleanExpiredOTPs();

  // Check for existing active OTP
  const existingOTP = await PasswordReset.findActiveOTP(email);

  if (existingOTP) {
    const rateLimit = otpService.validateAttemptRate(
      existingOTP.attempts,
      existingOTP.lastAttempt,
      5, // Max 5 attempts
      15 // 15 minutes lockout
    );

    if (!rateLimit.allowed) {
      throw new apiError(429, rateLimit.message);
    }
  }

  // Generate new OTP
  const otpData = otpService.generateOTPData(email);

  // Delete any existing OTP for this email and create new one
  await PasswordReset.deleteMany({ email });

  const passwordReset = new PasswordReset({
    email,
    hashedOTP: otpData.hashedOTP,
    otpCreatedAt: otpData.otpCreatedAt,
    otpExpiresAt: otpData.otpExpiresAt,
    attempts: 0,
    isUsed: false,
  });

  await passwordReset.save();

  // Send OTP email
  try {
    await emailService.sendOTPEmail(email, otpData.otp, user.fullname);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          email: email,
          expiresIn: "10 minutes",
          message: "OTP sent successfully",
        },
        "Password reset OTP sent to your email"
      )
    );
  } catch (error) {
    // Remove OTP data if email sending fails
    await PasswordReset.deleteMany({ email });

    console.error("Failed to send OTP email:", error);

    // For testing purposes, return the OTP in the response when email fails
    // REMOVE THIS IN PRODUCTION!
    if (process.env.NODE_ENV !== "production") {
      return res.status(200).json(
        new apiResponse(
          200,
          {
            email: email,
            expiresIn: "10 minutes",
            message: "Email service failed, but OTP generated for testing",
            testOTP: otpData.otp, // ONLY FOR TESTING!
          },
          "Password reset OTP generated (email service failed)"
        )
      );
    }

    throw new apiError(500, "Failed to send OTP email. Please try again.");
  }
});

// Verify OTP
const verifyResetOTP = asyncHandler(async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    throw new apiError(400, "OTP is required");
  }

  const activeResets = await PasswordReset.find({
    otpExpiresAt: { $gt: new Date() },
    isUsed: false,
  });

  let validReset = null;
  let user = null;

  // Check each active reset to find matching OTP
  for (const reset of activeResets) {
    const isValidOTP = otpService.verifyOTP(otp, reset.email, reset.hashedOTP);
    if (isValidOTP) {
      validReset = reset;
      break;
    }
  }

  if (!validReset) {
    throw new apiError(400, "Invalid or expired OTP");
  }

  // Find user using the email from the valid reset
  user = await User.findOne({ email: validReset.email });
  if (!user) {
    user = await Provider.findOne({ email: validReset.email });
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  // Determine user type for token generation
  const userType = user.role === "provider" ? "provider" : "user";

  // Check rate limiting on the found reset record
  const rateLimit = otpService.validateAttemptRate(
    validReset.attempts,
    validReset.lastAttempt,
    5, // Max 5 attempts
    15 // 15 minutes lockout
  );

  if (!rateLimit.allowed) {
    throw new apiError(429, rateLimit.message);
  }

  // Update attempt count
  validReset.attempts += 1;
  validReset.lastAttempt = new Date();

  // Mark OTP as used and save
  validReset.isUsed = true;
  await validReset.save();

  // Generate reset token
  const resetToken = jwt.sign(
    {
      userId: user._id,
      email: user.email,
      userType: userType,
      purpose: "password-reset",
    },
    process.env.RESET_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "15m" } // Reset token expires in 15 minutes
  );

  return res.status(200).json(
    new apiResponse(
      200,
      {
        resetToken,
        expiresIn: "15 minutes",
        message: "OTP verified successfully",
      },
      "OTP verified. You can now reset your password."
    )
  );
});

// Resend OTP (similar to forgotPassword but enforces a short resend cooldown)
const resendResetOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email is required");
  }

  // Find user in both collections
  let user = await User.findOne({ email });

  if (!user) {
    user = await Provider.findOne({ email });
  }

  if (!user) {
    throw new apiError(404, "User with this email does not exist");
  }

  await PasswordReset.cleanExpiredOTPs();

  // If an active OTP exists, enforce a short cooldown to prevent rapid resends
  const existingOTP = await PasswordReset.findActiveOTP(email);

  const RESEND_COOLDOWN_SECONDS = 30; // require at least 30s between resends

  if (existingOTP) {
    const now = new Date();
    const secondsSinceCreated = Math.floor(
      (now.getTime() - new Date(existingOTP.otpCreatedAt).getTime()) / 1000
    );

    if (secondsSinceCreated < RESEND_COOLDOWN_SECONDS) {
      const wait = RESEND_COOLDOWN_SECONDS - secondsSinceCreated;
      throw new apiError(
        429,
        `Please wait ${wait} seconds before requesting OTP again.`
      );
    }

    // Optional: also check validateAttemptRate to ensure the record isn't locked due to failures
    const rateLimit = otpService.validateAttemptRate(
      existingOTP.attempts,
      existingOTP.lastAttempt,
      5,
      15
    );

    if (!rateLimit.allowed) {
      throw new apiError(429, rateLimit.message);
    }
  }

  // Generate new OTP data
  const otpData = otpService.generateOTPData(email);

  // Remove any existing OTP records and create a fresh one
  await PasswordReset.deleteMany({ email });

  const passwordReset = new PasswordReset({
    email,
    hashedOTP: otpData.hashedOTP,
    otpCreatedAt: otpData.otpCreatedAt,
    otpExpiresAt: otpData.otpExpiresAt,
    attempts: 0,
    isUsed: false,
  });

  await passwordReset.save();

  // Send OTP email
  try {
    await emailService.sendOTPEmail(email, otpData.otp, user.fullname);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          email: email,
          expiresIn: "10 minutes",
          message: "OTP resent successfully",
        },
        "Password reset OTP resent to your email"
      )
    );
  } catch (error) {
    // Remove OTP data if email sending fails
    await PasswordReset.deleteMany({ email });

    console.error("Failed to resend OTP email:", error);

    if (process.env.NODE_ENV !== "production") {
      return res.status(200).json(
        new apiResponse(
          200,
          {
            email: email,
            expiresIn: "10 minutes",
            message: "Email service failed, but OTP generated for testing",
            testOTP: otpData.otp,
          },
          "Password reset OTP generated (email service failed)"
        )
      );
    }

    throw new apiError(500, "Failed to resend OTP email. Please try again.");
  }
});

// Reset Password with Token (via Bearer header)
const resetPassword = asyncHandler(async (req, res) => {
  const { newPassword, confirmPassword } = req.body;

  // Extract reset token from Authorization header
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new apiError(401, "Reset token is required in Authorization header");
  }

  const resetToken = authHeader.substring(7); // Remove "Bearer " prefix

  if (!resetToken) {
    throw new apiError(401, "Invalid or empty reset token");
  }

  if (!newPassword || !confirmPassword) {
    throw new apiError(400, "New password and confirm password are required");
  }

  if (newPassword !== confirmPassword) {
    throw new apiError(400, "New password and confirm password do not match");
  }

  if (newPassword.length < 6) {
    throw new apiError(400, "Password must be at least 6 characters long");
  }

  // Verify reset token
  let decoded;
  try {
    decoded = jwt.verify(
      resetToken,
      process.env.RESET_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET
    );
  } catch (error) {
    throw new apiError(401, "Invalid or expired reset token");
  }

  if (decoded.purpose !== "password-reset") {
    throw new apiError(401, "Invalid reset token");
  }

  // Find user based on userType from token
  let user;
  if (decoded.userType === "provider") {
    user = await Provider.findById(decoded.userId);
  } else {
    user = await User.findById(decoded.userId);
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  if (user.email !== decoded.email) {
    throw new apiError(401, "Invalid reset token");
  }

  // Update password
  user.password = newPassword; // Will be hashed by pre-save middleware
  user.refreshToken = undefined; // Invalidate all refresh tokens
  await user.save();

  // Send confirmation email
  try {
    await emailService.sendPasswordResetConfirmation(user.email, user.fullname);
  } catch (error) {
    console.error("Failed to send confirmation email:", error);
    // Don't throw error here as password was already reset successfully
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { message: "Password reset successful" },
        "Password has been reset successfully. Please login with your new password."
      )
    );
});

export {
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refreshAccessToken,
  registerUser,
  resendResetOTP,
  resetPassword,
  testEmail,
  upgradeToProvider,
  verifyResetOTP,
};
