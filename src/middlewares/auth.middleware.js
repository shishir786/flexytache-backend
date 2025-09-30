import jwt from "jsonwebtoken";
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

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    // Get the user based on role in the token
    const UserModel = decoded.role === "provider" ? Provider : User;
    const user = await UserModel.findById(decoded?._id).select(
      "-password -refreshToken"
    );

    if (!user) {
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
