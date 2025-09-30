import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { uploadToCloudinary } from "../utility/cloudinary.js";
import {
  combineNames,
  formatUserForResponse,
} from "../utility/name-helpers.js";
import { User } from "./schema/user.model.js";

const currentUser = asyncHandler(async (req, res) => {
  const formattedUser = formatUserForResponse(req.user);

  return res
    .status(200)
    .json(
      new apiResponse(200, { user: formattedUser }, "User fetched successfully")
    );
});

const updateUser = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, mobile } = req.body;

  if (!(firstName || lastName || email || mobile)) {
    throw new apiError(
      400,
      "Please provide firstName, lastName, email or mobile"
    );
  }

  // Build update object
  const updateData = {};
  if (email) updateData.email = email;
  if (mobile) updateData.mobile = mobile;

  // Combine firstName and lastName if provided
  if (firstName || lastName) {
    // Get current user to preserve existing name parts if only one is provided
    const currentUser = await User.findById(req.user?._id);
    const currentFirstName = currentUser.fullname.split(" ")[0] || "";
    const currentLastName =
      currentUser.fullname.split(" ").slice(1).join(" ") || "";

    const newFirstName = firstName || currentFirstName;
    const newLastName = lastName || currentLastName;
    updateData.fullname = combineNames(newFirstName, newLastName);
  }

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    { $set: updateData },
    { new: true }
  ).select("-password -refreshToken");

  // Format response with firstName and lastName
  const formattedUser = formatUserForResponse(user);

  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "User updated successfully"));
});

const updateAvatar = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path;

  if (!avatarLocalPath) {
    throw new apiError(400, "Avatar file is required");
  }

  const avatar = await uploadToCloudinary(avatarLocalPath);

  if (!avatar.url) {
    throw new apiError(400, "Avatar upload failed");
  }

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    { $set: { avatar: avatar.url } },
    { new: true }
  ).select("-password");

  return res.status(200).json(new apiResponse(200, user, "Avatar updated"));
});

const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndDelete(req.user?._id);

  if (!user) {
    throw new apiError(404, "User not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, {}, `user ${user.fullname} deleted successfully`)
    );
});

export { currentUser, deleteUser, updateAvatar, updateUser };
