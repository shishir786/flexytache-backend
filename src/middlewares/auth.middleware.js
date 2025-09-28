import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import apiError from "../utils/api-error.js";
import asyncHandler from "../utils/async-handler.js";

export const verifyJWT = asyncHandler(async (req, res, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      throw new apiError(401, "Unauthorized access");
    }

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    const user = await User.findById(decoded?._id).select(
      "-password -refreshToken"
    );
    if (!user) {
      throw new apiError(401, "invalied access token");
    }

    req.user = user;
    next();
  } catch (error) {
    throw new apiError(401, "Unauthorized access");
  }
});

