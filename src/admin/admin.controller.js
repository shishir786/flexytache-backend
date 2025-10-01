import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { uploadToCloudinary } from "../utility/cloudinary.js";
import { Admin } from "./schema/admin.model.js";

// Create Admin (Super Admin only)
const createAdmin = asyncHandler(async (req, res) => {
  const { fullname, email, password, adminLevel, permissions } = req.body;

  if (!fullname || !email || !password) {
    throw new apiError(400, "Fullname, email, and password are required");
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
    const profileImage = await uploadToCloudinary(profileImageLocalPath);
    if (profileImage) {
      profileImageUrl = profileImage.url;
    }
  }

  const admin = await Admin.create({
    fullname,
    email,
    password,
    profileImage: profileImageUrl,
    adminLevel: adminLevel || "admin",
    permissions: permissions || [
      "manage_users",
      "manage_services",
      "manage_bookings",
      "manage_categories",
    ],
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
        "Admin created successfully"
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
  const { fullname } = req.body;

  const admin = await Admin.findById(req.admin._id);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Update fullname if provided
  if (fullname) {
    admin.fullname = fullname;
  }

  // Handle profile image upload
  if (req.files?.profileImage?.[0]) {
    const profileImageLocalPath = req.files.profileImage[0].path;
    const profileImage = await uploadToCloudinary(profileImageLocalPath);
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
  const { page = 1, limit = 10, adminLevel, isActive } = req.query;

  const filter = {};
  if (adminLevel) filter.adminLevel = adminLevel;
  if (isActive !== undefined) filter.isActive = isActive === "true";

  const admins = await Admin.find(filter)
    .select("-password -refreshToken")
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .sort({ createdAt: -1 });

  const totalAdmins = await Admin.countDocuments(filter);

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
  const { fullname, adminLevel, permissions, managedSections } = req.body;

  const admin = await Admin.findById(adminId);
  if (!admin) {
    throw new apiError(404, "Admin not found");
  }

  // Update fields if provided
  if (fullname) admin.fullname = fullname;
  if (adminLevel) admin.adminLevel = adminLevel;
  if (permissions) admin.permissions = permissions;
  if (managedSections) admin.managedSections = managedSections;

  // Handle profile image upload
  if (req.files?.profileImage?.[0]) {
    const profileImageLocalPath = req.files.profileImage[0].path;
    const profileImage = await uploadToCloudinary(profileImageLocalPath);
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

export {
  adminLogin,
  adminLogout,
  changeAdminPassword,
  createAdmin,
  deleteAdmin,
  getAdminById,
  getAllAdmins,
  getCurrentAdmin,
  toggleAdminStatus,
  updateAdmin,
  updateAdminProfile,
};
