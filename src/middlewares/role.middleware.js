import apiError from "../utility/api-error.js";
import asyncHandler from "../utility/async-handler.js";

/**
 * Middleware to check if the authenticated user is a provider
 */
export const requireProvider = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new apiError(401, "Authentication required");
  }

  if (req.user.role !== "provider") {
    throw new apiError(403, "Provider access required");
  }

  next();
});

/**
 * Middleware to check if the authenticated user is a regular user (not provider)
 */
export const requireUser = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new apiError(401, "Authentication required");
  }

  if (req.user.role !== "user") {
    throw new apiError(403, "User access required");
  }

  next();
});

/**
 * Middleware to check if the authenticated user is either user or provider
 * (basically just checks authentication)
 */
export const requireAuthenticated = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new apiError(401, "Authentication required");
  }

  next();
});
