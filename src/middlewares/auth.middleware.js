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

    if (!token) {
      throw new apiError(401, "Unauthorized access");
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch (jwtErr) {
      throw new apiError(401, jwtErr.message || "Unauthorized access");
    }

    // If token belongs to an admin, resolve Admin and allow admin access to user routes
    if (decoded.role === "admin") {
      // Include refreshToken when loading admin into req context to avoid
      // accidental removal of the token if the document is saved later in
      // the request lifecycle. Controllers should never send refreshToken
      // back to clients directly.
      const admin = await Admin.findById(decoded?._id).select("-password");
      if (!admin) {
        console.debug(
          "[auth.verifyJWT] admin not found for id:",
          decoded?._id,
          "tokenRole:",
          decoded?.role
        );
        throw new apiError(401, "Invalid access token");
      }
      // Attach both req.admin and req.user for compatibility
      req.admin = admin;
      req.user = admin; // allow handlers expecting req.user to function
      return next();
    }

    // Get the user based on role in the token (provider or regular user)
    const UserModel = decoded.role === "provider" ? Provider : User;
    // Same rationale as above: include refreshToken on the loaded document
    // so that subsequent saves don't unintentionally clear it from the DB.
    let user = await UserModel.findById(decoded?._id).select("-password");

    if (!user) {
      console.debug(
        "[auth.verifyJWT] user not found for id:",
        decoded?._id,
        "tokenRole:",
        decoded?.role
      );
      // add request-level context to help debugging
      console.debug(
        "[auth.verifyJWT] request path:",
        req.method,
        req.originalUrl
      );
      throw new apiError(401, "Invalid access token");
    }

    // Verify that the role in token matches the role in database
    if (user.role !== decoded.role) {
      // Token role doesn't match DB role. This can happen when a user
      // was upgraded/downgraded (user <-> provider) or user data changed
      // without issuing a new token. Try to resolve the account by
      // checking the alternate collection before rejecting the token.
      try {
        const AltModel = decoded.role === "provider" ? User : Provider;
        const altUser = await AltModel.findById(decoded?._id).select(
          "-password -refreshToken"
        );
        if (altUser) {
          // Accept the request using the resolved account (safer than
          // forcing the client to immediately logout). Note: token will
          // still represent the old role; consider reissuing a token on
          // next login if you need tokens to reflect role changes.
          req.user = altUser;
          return next();
        }
      } catch (err) {
        console.debug(
          "[auth.verifyJWT] error while resolving alternate user role:",
          err
        );
      }

      throw new apiError(401, "Invalid token role");
    }

    req.user = user;
    next();
  } catch (error) {
    // Preserve ApiError details where possible to make debugging easier
    if (error instanceof apiError) throw error;
    console.error("[auth.verifyJWT] unexpected error:", error);
    throw new apiError(401, error?.message || "Unauthorized access");
  }
});
