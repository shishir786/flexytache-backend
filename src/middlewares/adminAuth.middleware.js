import jwt from "jsonwebtoken";
import { Admin } from "../admin/schema/admin.model.js";
import apiError from "../utility/api-error.js";
import asyncHandler from "../utility/async-handler.js";

export const verifyAdminJWT = asyncHandler(async (req, res, next) => {
  try {
    console.log("🔐 Admin Auth Debug:", {
      url: req.url,
      method: req.method,
      cookies: Object.keys(req.cookies || {}),
      hasAuthHeader: !!req.header("Authorization"),
      authHeader: req.header("Authorization")?.substring(0, 20) + "...",
    });

    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    console.log("🔐 Token check:", {
      hasToken: !!token,
      tokenSource: req.cookies?.accessToken ? "cookie" : "header",
    });

    if (!token) {
      throw new apiError(401, "Unauthorized access - No token provided");
    }

    let decodedToken;
    try {
      decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch (jwtError) {
      throw new apiError(401, "Invalid or expired token");
    }

    // Check if the token has admin role
    if (!decodedToken.role || decodedToken.role !== "admin") {
      throw new apiError(401, "Admin access required");
    }

    const admin = await Admin.findById(decodedToken?._id).select(
      "-password -refreshToken"
    );

    if (!admin) {
      throw new apiError(401, "Invalid Access Token - Admin not found");
    }

    console.log("✅ Admin authenticated:", {
      adminId: admin._id,
      adminEmail: admin.email,
      adminRole: admin.role,
    });

    req.admin = admin;
    next();
  } catch (error) {
    // If it's already an apiError, throw it as is
    if (error instanceof apiError) {
      throw error;
    }
    // Otherwise, create a new apiError
    throw new apiError(401, "Unauthorized access");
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

// Middleware to check if admin has any of the specified permissions
export const requireAnyPermission = (...permissions) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.admin) {
      throw new apiError(401, "Admin authentication required");
    }

    // Super admins have all permissions
    if (req.admin.adminLevel === "super_admin") {
      return next();
    }

    // Check if admin has any of the required permissions
    const hasPermission = permissions.some((permission) =>
      req.admin.permissions.includes(permission)
    );

    if (!hasPermission) {
      throw new apiError(
        403,
        `Permission denied: One of [${permissions.join(", ")}] required`
      );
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
