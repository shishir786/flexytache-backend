import jwt from "jsonwebtoken";
import PasswordReset from "../auth/schema/password-reset.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import emailService from "../utility/email-service.js";
import { saveToLocal } from "../utility/local-storage.js";
import otpService from "../utility/otp-service.js";
import { Admin } from "./schema/admin.model.js";
import ExcelJS from "exceljs";
import { User } from "../users/schema/user.model.js";
import { Provider } from "../users/schema/provider.model.js";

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

  // Set cookie options similar to user login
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
  const adminSafe = await Admin.findById(req.admin._id).select(
    "-password -refreshToken"
  );
  return res
    .status(200)
    .json(
      new apiResponse(200, adminSafe, "Current admin fetched successfully")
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

// Export all users to XLSX (admin)
const exportAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find({}).lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Users");

  // Define header columns
  const headers = [
    { header: "_id", key: "_id", width: 24 },
    { header: "fullname", key: "fullname", width: 32 },
    { header: "email", key: "email", width: 32 },
    { header: "mobileNumber", key: "mobileNumber", width: 20 },
    { header: "isPremiumMember", key: "isPremiumMember", width: 12 },
    { header: "points", key: "points", width: 12 },
    { header: "createdAt", key: "createdAt", width: 24 },
  ];

  sheet.columns = headers;

  // Title row (merged) and export date row
  const title = "Users Export";
  sheet.mergeCells(1, 1, 1, sheet.columns.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = {
    name: "Figtree",
    size: 18,
    bold: true,
    color: { argb: "FF1F4E78" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };

  const exportDate = `Export Date: ${new Date().toLocaleString()}`;
  sheet.mergeCells(2, 1, 2, sheet.columns.length);
  const dateCell = sheet.getCell(2, 1);
  dateCell.value = exportDate;
  dateCell.font = {
    name: "Figtree",
    size: 10,
    italic: true,
    color: { argb: "FF666666" },
  };
  dateCell.alignment = { vertical: "middle", horizontal: "right" };

  // Header row (row 3) - set each header cell explicitly to avoid misalignment
  for (let ci = 0; ci < headers.length; ci++) {
    const colIndex = ci + 1; // 1-based
    const cell = sheet.getCell(3, colIndex);
    cell.value = headers[ci].header;
    cell.font = { name: "Figtree", bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F4E78" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  }
  sheet.views = [{ state: "frozen", ySplit: 3 }];
  sheet.autoFilter = {
    from: { row: 3, col: 1 },
    to: { row: 3, col: sheet.columns.length },
  };

  // Add data rows (use ordered arrays to guarantee alignment with headers)
  users.forEach((u) => {
    const row = [
      u._id?.toString() || "",
      u.fullname || "",
      u.email || "",
      u.mobile || "",
      u.isPremiumMember ? "Yes" : "No",
      u.points ?? 0,
      u.createdAt ? new Date(u.createdAt) : null,
    ];

    sheet.addRow(row);
  });

  // Apply column formats: points as number, createdAt as datetime
  const createdAtIdx = headers.findIndex((h) => h.key === "createdAt") + 1;
  const pointsIdx = headers.findIndex((h) => h.key === "points") + 1;
  if (createdAtIdx) {
    sheet.getColumn(createdAtIdx).numFmt = "yyyy-mm-dd hh:mm:ss";
    sheet.getColumn(createdAtIdx).alignment = { horizontal: "center" };
  }
  if (pointsIdx) {
    sheet.getColumn(pointsIdx).numFmt = "#,##0";
    sheet.getColumn(pointsIdx).alignment = { horizontal: "right" };
  }

  // Style data rows (borders & alignment)
  for (let i = 4; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
      if (cell.col === createdAtIdx) cell.alignment = { horizontal: "center" };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="users_export_${new Date().toISOString()}.xlsx"`
  );

  return res.send(Buffer.from(buffer));
});

// Export all providers to XLSX (admin)
const exportAllProviders = asyncHandler(async (req, res) => {
  const providers = await Provider.find({}).lean();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Providers");

  const headers = [
    { header: "_id", key: "_id", width: 24 },
    { header: "fullname", key: "fullname", width: 32 },
    { header: "email", key: "email", width: 32 },
    { header: "mobile", key: "mobile", width: 20 },
    { header: "hourlyPrice", key: "hourlyPrice", width: 12 },
    { header: "isPremiumMember", key: "isPremiumMember", width: 12 },
    { header: "totalReviews", key: "totalReviews", width: 12 },
    { header: "jobCompleted", key: "jobCompleted", width: 14 },
    { header: "createdAt", key: "createdAt", width: 24 },
  ];

  sheet.columns = headers;
  // Title row (merged) and export date row for providers
  const title = "Providers Export";
  sheet.mergeCells(1, 1, 1, sheet.columns.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = {
    name: "Figtree",
    size: 18,
    bold: true,
    color: { argb: "FF1F4E78" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };

  const exportDate = `Export Date: ${new Date().toLocaleString()}`;
  sheet.mergeCells(2, 1, 2, sheet.columns.length);
  const dateCell = sheet.getCell(2, 1);
  dateCell.value = exportDate;
  dateCell.font = {
    name: "Figtree",
    size: 10,
    italic: true,
    color: { argb: "FF666666" },
  };
  dateCell.alignment = { vertical: "middle", horizontal: "right" };

  // Header row (row 3) - set each header cell explicitly to avoid misalignment
  for (let ci = 0; ci < headers.length; ci++) {
    const colIndex = ci + 1; // 1-based
    const cell = sheet.getCell(3, colIndex);
    cell.value = headers[ci].header;
    cell.font = { name: "Figtree", bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F4E78" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  }
  sheet.views = [{ state: "frozen", ySplit: 3 }];
  sheet.autoFilter = {
    from: { row: 3, col: 1 },
    to: { row: 3, col: sheet.columns.length },
  };

  // Add data rows (use ordered arrays to guarantee alignment with headers)
  providers.forEach((p) => {
    const row = [
      p._id?.toString() || "",
      p.fullname || "",
      p.email || "",
      p.mobile || "",
      p.hourlyPrice ?? 0,
      p.isPremiumMember ? "Yes" : "No",
      p.totalReviews ?? 0,
      // jobCompleted maps to stats.completedBookings if present
      p.stats?.completedBookings ?? 0,
      p.createdAt ? new Date(p.createdAt) : null,
    ];

    sheet.addRow(row);
  });

  // Apply column formats
  const createdAtIdxP = headers.findIndex((h) => h.key === "createdAt") + 1;
  const totalReviewsIdx =
    headers.findIndex((h) => h.key === "totalReviews") + 1;
  const hourlyPriceIdx = headers.findIndex((h) => h.key === "hourlyPrice") + 1;
  if (createdAtIdxP) {
    sheet.getColumn(createdAtIdxP).numFmt = "yyyy-mm-dd hh:mm:ss";
    sheet.getColumn(createdAtIdxP).alignment = { horizontal: "center" };
  }
  if (totalReviewsIdx) {
    sheet.getColumn(totalReviewsIdx).numFmt = "#,##0";
    sheet.getColumn(totalReviewsIdx).alignment = { horizontal: "right" };
  }
  if (hourlyPriceIdx) {
    sheet.getColumn(hourlyPriceIdx).numFmt = "#,##0.00";
    sheet.getColumn(hourlyPriceIdx).alignment = { horizontal: "right" };
  }

  // Style data rows
  for (let i = 4; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="providers_export_${new Date().toISOString()}.xlsx"`
  );

  return res.send(Buffer.from(buffer));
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

// Resend Admin Reset OTP
const resendAdminResetOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new apiError(400, "Email is required");
  }

  // Find admin by email
  const admin = await Admin.findOne({ email });

  if (!admin) {
    throw new apiError(404, "Admin with this email does not exist");
  }

  if (!admin.isActive) {
    throw new apiError(403, "Admin account is deactivated");
  }

  await PasswordReset.cleanExpiredOTPs();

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
    await emailService.sendOTPEmail(email, otpData.otp, admin.fullname);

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

    console.error("Failed to resend admin OTP email:", error);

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
          "Admin password reset OTP generated (email service failed)"
        )
      );
    }

    throw new apiError(500, "Failed to resend OTP email. Please try again.");
  }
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
  resendAdminResetOTP,
  exportAllUsers,
  exportAllProviders,
};
