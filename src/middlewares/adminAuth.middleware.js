import jwt from "jsonwebtoken";
import { Admin } from "../admin/schema/admin.model.js";
import apiError from "../utility/api-error.js";
import asyncHandler from "../utility/async-handler.js";

// Default permission sets by admin level (used as fallback if stored permissions missing)
const DEFAULT_PERMS_BY_LEVEL = {
  super_admin: [
    "manage_users",
    "manage_services",
    "manage_bookings",
    "manage_categories",
    "manage_payments",
    "manage_blogs",
    "manage_legaldocs",
    "manage_settings",
    "manage_admins",
    "view_admins",
    "view_analytics",
    "create_admin",
    "delete_admin",
    "view_payments",
  ],
  admin: [
    "manage_users",
    "manage_services",
    "manage_bookings",
    "manage_categories",
    "manage_payments",
    "manage_blogs",
    "manage_legaldocs",
    "manage_settings",
    "view_admins",
    "view_analytics",
    "view_payments",
  ],
  moderator: [
    "view_users",
    "view_providers",
    "view_services",
    "view_bookings",
    "view_categories",
    "view_payments",
    "manage_blogs",
    "manage_legaldocs",
    "view_settings",
    "view_analytics",
    "view_payments",
  ],
};

export const verifyAdminJWT = asyncHandler(async (req, res, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      console.debug(
        "[adminAuth.verifyAdminJWT] no token provided for request:",
        req.method,
        req.originalUrl
      );
      throw new apiError(401, "Unauthorized access - No token provided");
    }

    let decodedToken;
    try {
      decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch (jwtError) {
      console.debug(
        "[adminAuth.verifyAdminJWT] token verification failed:",
        jwtError.message,
        "request:",
        req.method,
        req.originalUrl
      );
      throw new apiError(401, "Invalid or expired token");
    }

    // Check if the token has admin role
    if (!decodedToken.role || decodedToken.role !== "admin") {
      console.debug(
        "[adminAuth.verifyAdminJWT] token role invalid:",
        decodedToken,
        "request:",
        req.method,
        req.originalUrl
      );
      throw new apiError(401, "Admin access required");
    }

    // Include refreshToken in the loaded admin document to avoid accidental
    // deletion if controllers call save() on the admin object later during
    // the request lifecycle. Responses must not leak the refreshToken.
    const admin = await Admin.findById(decodedToken?._id).select("-password");

    if (!admin) {
      console.debug(
        "[adminAuth.verifyAdminJWT] admin not found for id:",
        decodedToken?._id,
        "request:",
        req.method,
        req.originalUrl
      );
      throw new apiError(401, "Invalid Access Token - Admin not found");
    }

    req.admin = admin;
    next();
  } catch (error) {
    if (error instanceof apiError) throw error;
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

    const adminLevelKey = req.admin?.adminLevel || "moderator";
    // Combine stored permissions with defaults for the admin level.
    // This ensures admins retain their explicit permissions while still
    // granting level-default view permissions when needed.
    const storedPerms = Array.isArray(req.admin.permissions)
      ? req.admin.permissions
      : [];
    const defaultPerms = DEFAULT_PERMS_BY_LEVEL[adminLevelKey] || [];
    const effectivePermissions = Array.from(
      new Set([...defaultPerms, ...storedPerms])
    );

    if (!effectivePermissions.includes(permission)) {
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

    const adminLevelKey = req.admin?.adminLevel || "moderator";
    const storedPerms = Array.isArray(req.admin.permissions)
      ? req.admin.permissions
      : [];
    const defaultPerms = DEFAULT_PERMS_BY_LEVEL[adminLevelKey] || [];
    const effectivePermissions = Array.from(
      new Set([...defaultPerms, ...storedPerms])
    );

    const hasPermission = permissions.some((permission) =>
      effectivePermissions.includes(permission)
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
