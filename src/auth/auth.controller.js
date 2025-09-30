import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { uploadToCloudinary } from "../utility/cloudinary.js";
import {
  getMobileSearchQueries,
  isValidFrenchMobile,
  normalizeFrenchMobile,
} from "../utility/mobile-helpers.js";
import {
  combineNames,
  formatUserForResponse,
} from "../utility/name-helpers.js";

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
    avatar = await uploadToCloudinary(avatarLocalPath);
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
    serviceName,
    serviceCategory,
    experienceYears,
    hourlyPrice,
    serviceDescription,
    serviceLocation, // This could be zipcode from UI
    businessName,
    businessType = "individual",
  } = req.body;

  if (!serviceName || !serviceCategory || !experienceYears || !hourlyPrice) {
    throw new apiError(
      400,
      "Service name, category, experience, and hourly price are required"
    );
  }

  // Parse location data (zipcode from UI)
  let locationData = {};
  if (serviceLocation) {
    locationData = {
      zipCode: serviceLocation,
      serviceRadius: 50, // default from UI "150 Miles from"
    };
  }

  // Use transaction to ensure data consistency
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Create provider with existing user data + provider-specific data
    const newProvider = await Provider.create(
      [
        {
          // Copy all base user data
          fullname: existingUser.fullname,
          email: existingUser.email,
          mobile: existingUser.mobile,
          password: existingUser.password, // Already hashed
          avatar: existingUser.avatar,
          isPremiumMember: existingUser.isPremiumMember,
          role: "provider", // Set role to provider

          // Provider-specific fields
          payouts: 0,
          services: [], // Will be populated when they create actual services

          // Store initial service intent (can be used to create first service)
          initialService: {
            name: serviceName,
            category: serviceCategory,
            experienceYears: parseInt(experienceYears),
            hourlyPrice: parseFloat(hourlyPrice),
            description: serviceDescription || "",
            location: locationData,
          },

          // Business information
          businessInfo: {
            businessName: businessName || existingUser.fullname,
            businessType: businessType,
          },
        },
      ],
      { session }
    );

    // Delete the original User record to prevent duplicate logins
    await User.findByIdAndDelete(existingUser._id, { session });

    // Commit the transaction
    await session.commitTransaction();

    const createdProvider = await Provider.findById(newProvider[0]._id).select(
      "-password -refreshToken"
    );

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
  const { emailOrMobile, password } = req.body;

  if (!emailOrMobile) {
    throw new apiError(400, "Email or mobile number is required");
  }

  if (!password) {
    throw new apiError(400, "Password is required");
  }

  // Determine if input is email or mobile
  const isEmail = emailOrMobile.includes("@");

  let searchQuery;
  if (isEmail) {
    searchQuery = { email: emailOrMobile };
  } else {
    // For mobile, normalize the input and get all possible query formats
    const normalizedMobile = normalizeFrenchMobile(emailOrMobile);
    const mobileQueries = getMobileSearchQueries(normalizedMobile);
    searchQuery = { mobile: { $in: mobileQueries } };
  }

  // Try to find user in both collections (provider first, then user)
  let user = await Provider.findOne(searchQuery);

  // If found in Provider collection, make sure no duplicate User exists
  if (user) {
    // Clean up any duplicate User record (for accounts upgraded before the fix)
    await User.findOneAndDelete(searchQuery);
  } else {
    // If not found in Provider, check User collection
    user = await User.findOne(searchQuery);
  }

  if (!user) {
    throw new apiError(404, "User does not exist");
  }

  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new apiError(401, "Invalid credentials");
  }

  const { accessToken, refreshToken } =
    await generateAccessAndRefreshToken(user);

  // Format user for response with firstName and lastName
  const formattedUser = formatUserForResponse(user);
  delete formattedUser.password;
  delete formattedUser.refreshToken;

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new apiResponse(
        200,
        {
          user: formattedUser,
          accessToken,
          refreshToken,
          userType: user.role, // Get role from database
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

    if (!user) {
      throw new apiError(401, "Invalid refresh token");
    }

    if (incomingRefreshToken !== user?.refreshToken) {
      throw new apiError(401, "Refresh token is expired or used");
    }

    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    };

    const { accessToken, refreshToken: newRefreshToken } =
      await generateAccessAndRefreshToken(user._id, userType);

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", newRefreshToken, options)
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

export {
  changePassword,
  getCurrentUser,
  login,
  logout,
  refreshAccessToken,
  registerUser,
  upgradeToProvider,
};
