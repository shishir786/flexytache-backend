import jwt from "jsonwebtoken";
import { Admin } from "../admin/schema/admin.model.js";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import asyncHandler from "../utility/async-handler.js";

export const verifyJWT = asyncHandler(async (req, res, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    // DEBUG: log incoming cookie and auth header for troubleshooting
    console.debug("[auth.verifyJWT] cookies:", req.cookies);
    console.debug(
      "[auth.verifyJWT] Authorization header:",
      req.header("Authorization")
    );

    if (!token) {
      console.debug(
        "[auth.verifyJWT] No token found in cookie or Authorization header"
      );
      throw new apiError(401, "Unauthorized access");
    }

    // Slightly redact token when logging
    console.debug(
      "[auth.verifyJWT] token (truncated):",
      typeof token === "string" ? token.slice(0, 10) + "..." : token
    );

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      console.debug("[auth.verifyJWT] decoded token:", decoded);
    } catch (jwtErr) {
      console.error(
        "[auth.verifyJWT] jwt.verify error:",
        jwtErr && jwtErr.message
      );
      throw new apiError(401, jwtErr.message || "Unauthorized access");
    }

    // If token belongs to an admin, resolve Admin and allow admin access to user routes
    if (decoded.role === "admin") {
      const admin = await Admin.findById(decoded?._id).select(
        "-password -refreshToken"
      );
      if (!admin) {
        console.debug("[auth.verifyJWT] admin not found for id:", decoded?._id);
        throw new apiError(401, "Invalid access token");
      }
      // Attach both req.admin and req.user for compatibility
      req.admin = admin;
      req.user = admin; // allow handlers expecting req.user to function
      return next();
    }

    // Get the user based on role in the token (provider or regular user)
    const UserModel = decoded.role === "provider" ? Provider : User;
    const user = await UserModel.findById(decoded?._id).select(
      "-password -refreshToken"
    );

    if (!user) {
      console.debug("[auth.verifyJWT] user not found for id:", decoded?._id);
      throw new apiError(401, "Invalid access token");
    }

    // Verify that the role in token matches the role in database
    if (user.role !== decoded.role) {
      throw new apiError(401, "Invalid token role");
    }

    req.user = user;
    next();
  } catch (error) {
    throw new apiError(401, "Unauthorized access");
  }
});
