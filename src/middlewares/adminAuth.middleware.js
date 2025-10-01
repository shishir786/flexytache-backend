import jwt from "jsonwebtoken";
import { Admin } from "../admin/schema/admin.model.js";
import apiError from "../utility/api-error.js";
import asyncHandler from "../utility/async-handler.js";

export const verifyAdminJWT = asyncHandler(async (req, res, next) => {
  try {
    // Get token from cookies or Authorization header
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      throw new apiError(401, "Unauthorized access");
    }

    // Verify token
    const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    // Check if the token is for an admin
    if (decodedToken.role !== "admin") {
      throw new apiError(401, "Admin access required");
    }

    // Find admin
    const admin = await Admin.findById(decodedToken?._id).select(
      "-password -refreshToken"
    );

    if (!admin) {
      throw new apiError(401, "Invalid Access Token");
    }

    // Check if admin is active
    if (!admin.isActive) {
      throw new apiError(401, "Admin account is deactivated");
    }

    req.admin = admin;
    next();
  } catch (error) {
    throw new apiError(401, error?.message || "Invalid access token");
  }
});

// Middleware to check specific admin permissions
export const requirePermission = (permission) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.admin) {
      throw new apiError(401, "Admin authentication required");
    }

    // Super admins have all permissions
    if (req.admin.adminLevel === "super_admin") {
      return next();
    }

    // Check if admin has the required permission
    if (!req.admin.permissions.includes(permission)) {
      throw new apiError(403, `Permission denied: ${permission} required`);
    }

    next();
  });
};

// Middleware to check admin level
export const requireAdminLevel = (minLevel) => {
  const levelHierarchy = {
    moderator: 1,
    admin: 2,
    super_admin: 3,
  };

  return asyncHandler(async (req, res, next) => {
    if (!req.admin) {
      throw new apiError(401, "Admin authentication required");
    }

    const userLevel = levelHierarchy[req.admin.adminLevel] || 0;
    const requiredLevel = levelHierarchy[minLevel] || 0;

    if (userLevel < requiredLevel) {
      throw new apiError(403, `Access denied. ${minLevel} level required.`);
    }

    next();
  });
};
