import fs from "fs";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import {
  combineNames,
  formatUserForResponse,
} from "../utility/name-helpers.js";
import { Provider } from "./schema/provider.model.js";
import { User } from "./schema/user.model.js";

// Get recommended providers (public) - top providers by completed jobs
const getRecommendedProviders = asyncHandler(async (req, res) => {
  // optional query param `limit`, default 3
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || "3")));

  // Sort primarily by stats.completedBookings (descending), secondary by averageRating
  const providers = await Provider.find({})
    .select(
      "fullname email avatar stats.averageRating stats.completedBookings hourlyPrice averageRating totalReviews isPremiumMember"
    )
    .sort({ "stats.completedBookings": -1, averageRating: -1 })
    .limit(limit)
    .lean();

  return res
    .status(200)
    .json(
      new apiResponse(200, { providers }, "Recommended providers retrieved")
    );
});

const currentUser = asyncHandler(async (req, res) => {
  const formattedUser = formatUserForResponse(req.user);

  return res
    .status(200)
    .json(
      new apiResponse(200, { user: formattedUser }, "User fetched successfully")
    );
});

const updateUser = asyncHandler(async (req, res) => {
  const { firstName, lastName, mobile, location } = req.body;

  if (!(firstName || lastName || mobile || location)) {
    throw new apiError(
      400,
      "Please provide at least one of: firstName, lastName, mobile or location"
    );
  }

  // Build update object
  const updateData = {};
  if (mobile) updateData.mobile = mobile;
  if (location) updateData.location = location; // allow nested location object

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
    { new: true, runValidators: true }
  ).select("-password -refreshToken");

  // Format response with firstName and lastName
  const formattedUser = formatUserForResponse(user);

  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "User updated successfully"));
});

// Provider self-update (authenticated providers)
const updateProvider = asyncHandler(async (req, res) => {
  // Only providers may use this route
  if (req.user?.role !== "provider") {
    throw new apiError(
      403,
      "Only providers can update provider profile via this endpoint"
    );
  }

  const {
    firstName,
    lastName,
    mobile,
    location,
    hourlyPrice,
    description,
    serviceRadius,
  } = req.body;

  if (
    !(
      firstName ||
      lastName ||
      mobile ||
      location ||
      hourlyPrice ||
      description ||
      serviceRadius
    )
  ) {
    throw new apiError(400, "Please provide at least one field to update");
  }

  const updateData = {};
  if (mobile) updateData.mobile = mobile;
  if (location) updateData.location = location;
  if (hourlyPrice !== undefined) updateData.hourlyPrice = hourlyPrice;
  if (description) updateData.description = description;
  if (serviceRadius !== undefined) updateData.serviceRadius = serviceRadius;

  // Combine names if provided
  if (firstName || lastName) {
    const currentProvider = await Provider.findById(req.user._id);
    if (!currentProvider) throw new apiError(404, "Provider not found");

    const currentFirstName = currentProvider.fullname.split(" ")[0] || "";
    const currentLastName =
      currentProvider.fullname.split(" ").slice(1).join(" ") || "";

    const newFirstName = firstName || currentFirstName;
    const newLastName = lastName || currentLastName;
    updateData.fullname = combineNames(newFirstName, newLastName);
  }

  const updatedProvider = await Provider.findByIdAndUpdate(
    req.user._id,
    { $set: updateData },
    { new: true, runValidators: true }
  ).select("-password -refreshToken");

  if (!updatedProvider) {
    throw new apiError(404, "Provider not found");
  }

  const formatted = formatUserForResponse(updatedProvider);
  return res
    .status(200)
    .json(new apiResponse(200, formatted, "Provider updated successfully"));
});

const updateAvatar = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path;

  if (!avatarLocalPath) {
    throw new apiError(400, "Avatar file is required");
  }

  const avatarUpload = await saveToLocal(avatarLocalPath);

  if (!avatarUpload?.url) {
    // Diagnostic information
    try {
      console.error("Avatar upload failed - saveToLocal returned null", {
        fileProvided: !!req.file,
        tempPath: avatarLocalPath,
        tempExists: fs.existsSync(avatarLocalPath),
        tempSize: fs.existsSync(avatarLocalPath)
          ? fs.statSync(avatarLocalPath).size
          : null,
      });
    } catch (diagErr) {
      console.error("Error during avatar upload diagnostics", diagErr);
    }

    // Return a generic error to the client
    throw new apiError(500, "Avatar upload failed. Please try again later.");
  }

  // If the authenticated user is a provider, update the Provider doc
  if (req.user?.role === "provider") {
    const provider = await Provider.findByIdAndUpdate(
      req.user?._id,
      { $set: { avatar: avatarUpload.url } },
      { new: true }
    ).select("-password -refreshToken");

    if (!provider) {
      throw new apiError(404, "Provider not found");
    }

    const formatted = formatUserForResponse(provider);
    return res
      .status(200)
      .json(new apiResponse(200, formatted, "Avatar updated"));
  }

  // Otherwise update a normal User
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    { $set: { avatar: avatarUpload.url } },
    { new: true }
  ).select("-password -refreshToken");

  if (!user) {
    throw new apiError(404, "User not found");
  }

  const formattedUser = formatUserForResponse(user);
  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "Avatar updated"));
});

const uploadFeatureVideo = asyncHandler(async (req, res) => {
  const videoLocalPath = req.file?.path;
  const userId = req.user?._id;
  // no title is stored for feature videos

  if (!videoLocalPath) {
    throw new apiError(400, "Video file is required");
  }

  // Check if user is a provider
  const provider = await Provider.findById(userId);
  if (!provider) {
    throw new apiError(403, "Only providers can upload feature videos");
  }

  // Check if provider already has 3 videos (maximum limit)
  if (provider.featureVideos && provider.featureVideos.length >= 3) {
    throw new apiError(
      400,
      "Maximum 3 feature videos allowed. Please delete one before adding another."
    );
  }

  // Upload video to local storage
  const videoUpload = await saveToLocal(videoLocalPath);

  if (!videoUpload?.url) {
    throw new apiError(400, "Video upload failed");
  }

  // Add new video to the featureVideos array (no title stored)
  const newVideo = {
    url: videoUpload.url,
    uploadedAt: new Date(),
  };

  const updatedProvider = await Provider.findByIdAndUpdate(
    userId,
    {
      $push: { featureVideos: newVideo },
    },
    { new: true }
  ).select("-password -refreshToken");

  return res.status(200).json(
    new apiResponse(
      200,
      {
        featureVideos: updatedProvider.featureVideos,
        addedVideo:
          updatedProvider.featureVideos[
            updatedProvider.featureVideos.length - 1
          ],
      },
      "Feature video uploaded successfully"
    )
  );
});

const deleteFeatureVideo = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const { videoId } = req.params; // Video ID to delete

  // Check if user is a provider
  const provider = await Provider.findById(userId);
  if (!provider) {
    throw new apiError(403, "Only providers can manage feature videos");
  }

  if (!provider.featureVideos || provider.featureVideos.length === 0) {
    throw new apiError(404, "No feature videos found");
  }

  // Find the video to delete
  const videoToDelete = provider.featureVideos.find(
    (video) => video._id.toString() === videoId
  );

  if (!videoToDelete) {
    throw new apiError(404, "Feature video not found");
  }

  // Remove the specific video from the array
  const updatedProvider = await Provider.findByIdAndUpdate(
    userId,
    { $pull: { featureVideos: { _id: videoId } } },
    { new: true }
  ).select("-password -refreshToken");

  return res.status(200).json(
    new apiResponse(
      200,
      {
        featureVideos: updatedProvider.featureVideos,
        deletedVideoId: videoId,
      },
      "Feature video deleted successfully"
    )
  );
});

// Get all feature videos for the authenticated provider
const getFeatureVideos = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  // Check if user is a provider
  const provider = await Provider.findById(userId).select("featureVideos");
  if (!provider) {
    throw new apiError(403, "Only providers can access feature videos");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        featureVideos: provider.featureVideos || [],
        totalVideos: provider.featureVideos?.length || 0,
        remainingSlots: 3 - (provider.featureVideos?.length || 0),
      },
      "Feature videos retrieved successfully"
    )
  );
});

// Public: get feature videos for a provider by providerId
const getProviderFeatureVideosPublic = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  const provider = await Provider.findById(providerId).select(
    "fullname avatar featureVideos"
  );

  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        providerId: provider._id,
        fullname: provider.fullname,
        featureVideos: provider.featureVideos || [],
      },
      "Provider feature videos retrieved successfully"
    )
  );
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

// Admin: Get user join counts per month for a given year
const getUserJoinRatio = asyncHandler(async (req, res) => {
  // Admin-only endpoint assumed to be protected by verifyAdminJWT in routes
  const year = parseInt(req.query.year || new Date().getFullYear());

  if (isNaN(year) || year < 2000 || year > 2100) {
    throw new apiError(400, "Invalid year parameter");
  }

  // Build start and end date for the year
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);

  // Aggregate users createdAt by month
  const results = await User.aggregate([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: { $month: "$createdAt" },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Convert to month-array (1..12)
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    monthName: [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ][i],
    count: 0,
  }));

  results.forEach((r) => {
    const idx = r._id - 1;
    if (months[idx]) months[idx].count = r.count;
  });

  return res
    .status(200)
    .json(new apiResponse(200, { year, monthly: months }, "User join ratio"));
});

// Admin: return total counts for users and providers
const getUserAndProviderCounts = asyncHandler(async (req, res) => {
  // Only admin routes call this; route is protected by verifyAdminJWT
  const totalUsers = await User.countDocuments({});
  const totalProviders = await Provider.countDocuments({});

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { totalUsers, totalProviders },
        "User and provider counts retrieved"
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

// =======================================================
// Admin Functions (Admin only)
// =======================================================

// Get all users (Admin only)
const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, search, role, isPremiumMember } = req.query;

  const query = {};

  // Search by name or email
  if (search) {
    query.$or = [
      { fullname: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  // Filter by role if specified
  if (role) {
    query.role = role;
  }

  // Filter by premium membership flag if supplied (true/false)
  if (typeof isPremiumMember !== "undefined") {
    // Accept 'true'/'false' (case-insensitive) or boolean
    const val = String(isPremiumMember).toLowerCase();
    if (val === "true" || val === "false") {
      query.isPremiumMember = val === "true";
    }
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    select: "-password -refreshToken",
  };

  const users = await User.paginate(query, options);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        users: users.docs,
        pagination: {
          currentPage: users.page,
          totalPages: users.totalPages,
          totalUsers: users.totalDocs,
          hasNextPage: users.hasNextPage,
          hasPrevPage: users.hasPrevPage,
        },
      },
      "Users retrieved successfully"
    )
  );
});

// Get all providers (Admin only)
const getAllProviders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, search, status, isPremiumMember } = req.query;

  const query = {};

  // Search by name or email
  if (search) {
    query.$or = [
      { fullname: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  // Filter by status if specified
  if (status) {
    query.status = status;
  }

  // Filter by premium membership flag if supplied (true/false)
  if (typeof isPremiumMember !== "undefined") {
    const val = String(isPremiumMember).toLowerCase();
    if (val === "true" || val === "false") {
      query.isPremiumMember = val === "true";
    }
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    select: "-password -refreshToken",
  };

  const providers = await Provider.paginate(query, options);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        providers: providers.docs,
        pagination: {
          currentPage: providers.page,
          totalPages: providers.totalPages,
          totalProviders: providers.totalDocs,
          hasNextPage: providers.hasNextPage,
          hasPrevPage: providers.hasPrevPage,
        },
      },
      "Providers retrieved successfully"
    )
  );
});

// Get user by ID (Admin only)
const getUserById = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId).select("-password -refreshToken");

  if (!user) {
    throw new apiError(404, "User not found");
  }

  const formattedUser = formatUserForResponse(user);

  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "User retrieved successfully"));
});

// Get provider by ID (Admin only)
const getProviderById = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  const provider = await Provider.findById(providerId).select(
    "-password -refreshToken"
  );

  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const formattedProvider = formatUserForResponse(provider);

  return res
    .status(200)
    .json(
      new apiResponse(200, formattedProvider, "Provider retrieved successfully")
    );
});

// Update user by ID (Admin only)
const updateUserById = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { firstName, lastName, email, mobile, role } = req.body;

  if (!(firstName || lastName || email || mobile || role)) {
    throw new apiError(400, "Please provide at least one field to update");
  }

  // Build update object
  const updateData = {};
  if (email) updateData.email = email;
  if (mobile) updateData.mobile = mobile;
  if (role) updateData.role = role;

  // Combine firstName and lastName if provided
  if (firstName || lastName) {
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      throw new apiError(404, "User not found");
    }

    const currentFirstName = currentUser.fullname.split(" ")[0] || "";
    const currentLastName =
      currentUser.fullname.split(" ").slice(1).join(" ") || "";

    const newFirstName = firstName || currentFirstName;
    const newLastName = lastName || currentLastName;
    updateData.fullname = combineNames(newFirstName, newLastName);
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updateData },
    { new: true, runValidators: true }
  ).select("-password -refreshToken");

  if (!user) {
    throw new apiError(404, "User not found");
  }

  const formattedUser = formatUserForResponse(user);

  return res
    .status(200)
    .json(new apiResponse(200, formattedUser, "User updated successfully"));
});

// Update provider by ID (Admin only)
const updateProviderById = asyncHandler(async (req, res) => {
  const { providerId } = req.params;
  const {
    firstName,
    lastName,
    email,
    mobile,
    description,
    hourlyPrice,
    status,
  } = req.body;

  if (
    !(
      firstName ||
      lastName ||
      email ||
      mobile ||
      description ||
      hourlyPrice ||
      status
    )
  ) {
    throw new apiError(400, "Please provide at least one field to update");
  }

  // Build update object
  const updateData = {};
  if (email) updateData.email = email;
  if (mobile) updateData.mobile = mobile;
  if (description) updateData.description = description;
  if (hourlyPrice) updateData.hourlyPrice = hourlyPrice;
  if (status) updateData.status = status;

  // Combine firstName and lastName if provided
  if (firstName || lastName) {
    const currentProvider = await Provider.findById(providerId);
    if (!currentProvider) {
      throw new apiError(404, "Provider not found");
    }

    const currentFirstName = currentProvider.fullname.split(" ")[0] || "";
    const currentLastName =
      currentProvider.fullname.split(" ").slice(1).join(" ") || "";

    const newFirstName = firstName || currentFirstName;
    const newLastName = lastName || currentLastName;
    updateData.fullname = combineNames(newFirstName, newLastName);
  }

  const provider = await Provider.findByIdAndUpdate(
    providerId,
    { $set: updateData },
    { new: true, runValidators: true }
  ).select("-password -refreshToken");

  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const formattedProvider = formatUserForResponse(provider);

  return res
    .status(200)
    .json(
      new apiResponse(200, formattedProvider, "Provider updated successfully")
    );
});

// Delete user by ID (Admin only)
const deleteUserById = asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findByIdAndDelete(userId);

  if (!user) {
    throw new apiError(404, "User not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, {}, `User ${user.fullname} deleted successfully`)
    );
});

// Delete provider by ID (Admin only)
const deleteProviderById = asyncHandler(async (req, res) => {
  const { providerId } = req.params;

  const provider = await Provider.findByIdAndDelete(providerId);

  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        {},
        `Provider ${provider.fullname} deleted successfully`
      )
    );
});

export {
  currentUser,
  deleteFeatureVideo,
  deleteProviderById,
  deleteUser,
  deleteUserById,
  getAllProviders,
  // Admin functions
  getAllUsers,
  getFeatureVideos,
  getOwnProviderProfile,
  getProviderById,
  getProviderFeatureVideosPublic,
  getProviderProfile,
  getRecommendedProviders,
  getUserAndProviderCounts,
  getUserById,
  getUserJoinRatio,
  updateAvatar,
  updateProvider,
  updateProviderById,
  updateUser,
  updateUserById,
  uploadFeatureVideo,
};
