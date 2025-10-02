import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { uploadToCloudinary } from "../utility/cloudinary.js";
import {
  combineNames,
  formatUserForResponse,
} from "../utility/name-helpers.js";
import { Provider } from "./schema/provider.model.js";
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

const uploadFeatureVideo = asyncHandler(async (req, res) => {
  const videoLocalPath = req.file?.path;
  const { title, description } = req.body;
  const userId = req.user?._id;

  if (!videoLocalPath) {
    throw new apiError(400, "Video file is required");
  }

  // Check if user is a provider
  const provider = await Provider.findById(userId);
  if (!provider) {
    throw new apiError(403, "Only providers can upload feature videos");
  }

  // Upload video to Cloudinary with thumbnail generation
  const videoUpload = await uploadToCloudinary(videoLocalPath, {
    isVideo: true,
    folder: "provider-videos",
  });

  if (!videoUpload?.url) {
    throw new apiError(400, "Video upload failed");
  }

  // Get thumbnail from Cloudinary's eager transformation or generate URL
  const thumbnailUrl =
    videoUpload.eager?.[0]?.secure_url ||
    videoUpload.secure_url.replace(/\.[^/.]+$/, ".jpg");

  // Update provider with feature video
  const updatedProvider = await Provider.findByIdAndUpdate(
    userId,
    {
      $set: {
        featureVideo: {
          url: videoUpload.secure_url,
          thumbnail: thumbnailUrl,
          title: title || "Feature Video",
          description: description || "",
          duration: videoUpload.duration || 0,
          uploadedAt: new Date(),
        },
      },
    },
    { new: true }
  ).select("-password -refreshToken");

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { featureVideo: updatedProvider.featureVideo },
        "Feature video uploaded successfully"
      )
    );
});

const deleteFeatureVideo = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  // Check if user is a provider
  const provider = await Provider.findById(userId);
  if (!provider) {
    throw new apiError(403, "Only providers can manage feature videos");
  }

  if (!provider.featureVideo?.url) {
    throw new apiError(404, "No feature video found");
  }

  // Remove feature video from provider
  const updatedProvider = await Provider.findByIdAndUpdate(
    userId,
    { $unset: { featureVideo: 1 } },
    { new: true }
  ).select("-password -refreshToken");

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Feature video deleted successfully"));
});

const getProviderProfile = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  const provider = await Provider.findById(providerId)
    .populate({
      path: "services",
      select: "name description category pricing status createdAt",
      populate: {
        path: "category",
        select: "name slug icon",
      },
    })
    .select("-password -refreshToken");

  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const formattedProvider = formatUserForResponse(provider);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        formattedProvider,
        "Provider profile retrieved successfully"
      )
    );
});

const getOwnProviderProfile = asyncHandler(async (req, res) => {
  // Get provider profile for the authenticated user
  const provider = await Provider.findById(req.user._id)
    .populate({
      path: "services",
      select: "name description category pricing status servicePhoto createdAt",
      populate: {
        path: "category",
        select: "name slug icon",
      },
    })
    .select("-password -refreshToken");

  if (!provider) {
    throw new apiError(
      404,
      "Provider profile not found. Please complete your provider registration."
    );
  }

  const formattedProvider = formatUserForResponse(provider);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        formattedProvider,
        "Your provider profile retrieved successfully"
      )
    );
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

export {
  currentUser,
  deleteFeatureVideo,
  deleteUser,
  getOwnProviderProfile,
  getProviderProfile,
  updateAvatar,
  updateUser,
  uploadFeatureVideo,
};
