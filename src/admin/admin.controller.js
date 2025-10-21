import jwt from "jsonwebtoken";
import PasswordReset from "../auth/schema/password-reset.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import emailService from "../utility/email-service.js";
import { saveToLocal } from "../utility/local-storage.js";
import otpService from "../utility/otp-service.js";
import { Admin } from "./schema/admin.model.js";

// Create Admin (Super Admin only)
const createAdmin = asyncHandler(async (req, res) => {
  const { fullname, email, password, adminLevel, contactNumber } = req.body;

  if (!fullname || !email || !password || !adminLevel) {
    throw new apiError(
      400,
      "Fullname, email, password, and adminLevel are required"
    );
  }

  // Validate adminLevel
  if (!["super_admin", "admin", "moderator"].includes(adminLevel)) {
    throw new apiError(
      400,
      "Invalid adminLevel. Must be: super_admin, admin, or moderator"
    );
  }

  // Check if admin with email already exists
  const existingAdmin = await Admin.findOne({ email });
  if (existingAdmin) {
    throw new apiError(409, "Admin with this email already exists");
  }

  // Handle profile image upload
  let profileImageUrl = "";
  if (req.files?.profileImage?.[0]) {
    const profileImageLocalPath = req.files.profileImage[0].path;
    const profileImage = await saveToLocal(profileImageLocalPath);
    if (profileImage) {
      profileImageUrl = profileImage.url;
    }
  }

  // Create admin - permissions and sections will be auto-set based on adminLevel
  const admin = await Admin.create({
    fullname,
    email,
    password,
    profileImage: profileImageUrl,
    contactNumber,
    adminLevel, // Permissions and managedSections will be auto-assigned
  });

  const createdAdmin = await Admin.findById(admin._id).select(
    "-password -refreshToken"
  );

  return res
    .status(201)
    .json(
      new apiResponse(
        201,
        { admin: createdAdmin },
        `${adminLevel} created successfully`
      )
    );
});

// Admin Login
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new apiError(400, "Email and password are required");
  }

  // Find admin by email
  const admin = await Admin.findOne({ email, isActive: true });
  if (!admin) {
    throw new apiError(401, "Invalid email or password");
  }

  // Check password
  const isPasswordValid = await admin.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new apiError(401, "Invalid email or password");
  }

  // Generate tokens
  const accessToken = admin.generateAccessToken();
  const refreshToken = admin.generateRefreshToken();

  // Save refresh token to database
  admin.refreshToken = refreshToken;
  admin.lastLogin = new Date();
  await admin.save({ validateBeforeSave: false });

  const loggedInAdmin = await Admin.findById(admin._id).select(
    "-password -refreshToken"
  );

  const options = {
    httpOnly: true,
    secure: true,
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new apiResponse(
        200,
        {
          admin: loggedInAdmin,
          accessToken,
          refreshToken,
        },
        "Admin logged in successfully"
      )
    );
});

// Admin Logout
const adminLogout = asyncHandler(async (req, res) => {
  await Admin.findByIdAndUpdate(
    req.admin._id,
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
    secure: true,
  };

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new apiResponse(200, {}, "Admin logged out successfully"));
});

// Get Current Admin
const getCurrentAdmin = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(
      new apiResponse(200, req.admin, "Current admin fetched successfully")
    );
});

// Update Admin Profile
const updateAdminProfile = asyncHandler(async (req, res) => {
  const { fullname, contactNumber } = req.body;

  const admin = await Admin.findById(req.admin._id);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Update fullname if provided
  if (fullname) {
    admin.fullname = fullname;
  }

  // Update contact number if provided (optional)
  if (contactNumber !== undefined) {
    admin.contactNumber = contactNumber;
  }

  // Handle profile image upload
  if (req.files?.profileImage?.[0]) {
    const profileImageLocalPath = req.files.profileImage[0].path;
    const profileImage = await saveToLocal(profileImageLocalPath);
    if (profileImage) {
      admin.profileImage = profileImage.url;
    }
  }

  await admin.save();

  const updatedAdmin = await Admin.findById(admin._id).select(
    "-password -refreshToken"
  );

  return res
    .status(200)
    .json(
      new apiResponse(200, updatedAdmin, "Admin profile updated successfully")
    );
});

// Change Admin Password
const changeAdminPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    throw new apiError(400, "Old password and new password are required");
  }

  const admin = await Admin.findById(req.admin._id);
  const isPasswordCorrect = await admin.isPasswordCorrect(oldPassword);

  if (!isPasswordCorrect) {
    throw new apiError(400, "Invalid old password");
  }

  admin.password = newPassword;
  await admin.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Password changed successfully"));
});

// Get All Admins (Super Admin only)
const getAllAdmins = asyncHandler(async (req, res) => {
  // Accept pagination and filters
  const rawPage = req.query.page ?? "1";
  const rawLimit = req.query.limit ?? "10";
  const adminLevel = req.query.adminLevel;
  const isActive = req.query.isActive;
  // Accept either `q` or `search` as the query parameter for searching
  const qRaw = req.query.q ?? req.query.search ?? "";
  const q = qRaw ? String(qRaw).trim() : "";

  const page = Math.max(1, parseInt(rawPage, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(rawLimit, 10) || 10));

  const filter = {};
  if (adminLevel) filter.adminLevel = adminLevel;
  if (isActive !== undefined) filter.isActive = isActive === "true";

  // If a search query is provided, search fullname, email or contactNumber (case-insensitive)
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { fullname: { $regex: regex } },
      { email: { $regex: regex } },
      { contactNumber: { $regex: regex } },
    ];
  }

  const [admins, totalAdmins] = await Promise.all([
    Admin.find(filter)
      .select("-password -refreshToken")
      .limit(limit)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 }),
    Admin.countDocuments(filter),
  ]);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        admins,
        totalPages: Math.ceil(totalAdmins / limit),
        currentPage: page,
        totalAdmins,
      },
      "Admins fetched successfully"
    )
  );
});

// Get Single Admin (Super Admin only)
const getAdminById = asyncHandler(async (req, res) => {
  const { adminId } = req.params;

  const admin = await Admin.findById(adminId).select("-password -refreshToken");
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  return res
    .status(200)
    .json(new apiResponse(200, admin, "Admin fetched successfully"));
});

// Update Admin (Super Admin only)
const updateAdmin = asyncHandler(async (req, res) => {
  const { adminId } = req.params;
  const { fullname, adminLevel, contactNumber } = req.body;

  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Update fields if provided
  if (fullname) admin.fullname = fullname;
  if (adminLevel) admin.adminLevel = adminLevel;
  if (contactNumber !== undefined) admin.contactNumber = contactNumber;

  // Handle profile image upload
  if (req.files?.profileImage?.[0]) {
    const profileImageLocalPath = req.files.profileImage[0].path;
    const profileImage = await saveToLocal(profileImageLocalPath);
    if (profileImage) {
      admin.profileImage = profileImage.url;
    }
  }

  await admin.save();

  const updatedAdmin = await Admin.findById(adminId).select(
    "-password -refreshToken"
  );

  return res
    .status(200)
    .json(new apiResponse(200, updatedAdmin, "Admin updated successfully"));
});

// Delete Admin (Super Admin only)
const deleteAdmin = asyncHandler(async (req, res) => {
  const { adminId } = req.params;

  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Prevent deleting the last super admin
  if (admin.adminLevel === "super_admin") {
    const superAdminCount = await Admin.countDocuments({
      adminLevel: "super_admin",
    });
    if (superAdminCount <= 1) {
      throw new apiError(400, "Cannot delete the last super admin");
    }
  }

  await Admin.findByIdAndDelete(adminId);

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Admin deleted successfully"));
});

// Toggle Admin Status (Super Admin only)
const toggleAdminStatus = asyncHandler(async (req, res) => {
  const { adminId } = req.params;

  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Prevent disabling the last super admin
  if (admin.adminLevel === "super_admin" && admin.isActive) {
    const activeSuperAdmins = await Admin.countDocuments({
      adminLevel: "super_admin",
      isActive: true,
    });
    if (activeSuperAdmins <= 1) {
      throw new apiError(400, "Cannot disable the last super admin");
    }
  }

  admin.isActive = !admin.isActive;
  await admin.save();

  const updatedAdmin = await Admin.findById(adminId).select(
    "-password -refreshToken"
  );

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        updatedAdmin,
        `Admin ${admin.isActive ? "activated" : "deactivated"} successfully`
      )
    );
});

// Forgot Admin Password
const forgotAdminPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email is required");
  }

  // Find admin by email
  const admin = await Admin.findOne({ email });

  if (!admin) {
    throw new apiError(404, "Admin with this email does not exist");
  }

  // Check if admin is active
  if (!admin.isActive) {
    throw new apiError(403, "Admin account is deactivated");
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
    await emailService.sendOTPEmail(email, otpData.otp, admin.fullname);
  } catch (error) {
    console.error("Failed to send OTP email:", error);
    throw new apiError(500, "Failed to send password reset email");
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { email },
        "Password reset OTP sent to your email address"
      )
    );
});

// Verify Admin Reset OTP
const verifyAdminResetOTP = asyncHandler(async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    throw new apiError(400, "OTP is required");
  }

  const activeResets = await PasswordReset.find({
    otpExpiresAt: { $gt: new Date() },
    isUsed: false,
  });

  let validReset = null;
  let admin = null;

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

  // Find admin using the email from the valid reset
  admin = await Admin.findOne({ email: validReset.email });

  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  if (!admin.isActive) {
    throw new apiError(403, "Admin account is deactivated");
  }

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

  // Generate reset token for admin
  const resetToken = jwt.sign(
    {
      userId: admin._id,
      email: admin.email,
      userType: "admin",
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
      "OTP verified. You can now reset your admin password."
    )
  );
});

// Reset Admin Password
const resetAdminPassword = asyncHandler(async (req, res) => {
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

  if (decoded.purpose !== "password-reset" || decoded.userType !== "admin") {
    throw new apiError(401, "Invalid reset token");
  }

  // Find admin
  const admin = await Admin.findById(decoded.userId);

  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  if (!admin.isActive) {
    throw new apiError(403, "Admin account is deactivated");
  }

  // Update password
  admin.password = newPassword;
  await admin.save({ validateBeforeSave: false });

  // Send confirmation email
  try {
    await emailService.sendPasswordResetConfirmation(
      admin.email,
      admin.fullname
    );
  } catch (error) {
    console.error("Failed to send confirmation email:", error);
    // Don't throw error here as password was already reset successfully
  }

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Admin password reset successfully"));
});

export {
  adminLogin,
  adminLogout,
  changeAdminPassword,
  createAdmin,
  deleteAdmin,
  forgotAdminPassword,
  getAdminById,
  getAllAdmins,
  getCurrentAdmin,
  resetAdminPassword,
  toggleAdminStatus,
  updateAdmin,
  updateAdminProfile,
  verifyAdminResetOTP,
};
