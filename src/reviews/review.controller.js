import { ProviderService } from "../providerServices/schema/providerService.model.js";
import { Booking } from "../userBookings/schema/booking.model.js";
import { Provider } from "../users/schema/provider.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Review } from "./schema/review.model.js";

// Create a new review for a completed service
const createReview = asyncHandler(async (req, res) => {
  const { ratings, comment } = req.body;
  const { bookingId } = req.params;
  const userId = req.user._id;

  if (!ratings || !bookingId) {
    throw new apiError(400, "Ratings and booking ID are required");
  }

  // Validate ratings object structure
  const { service, behavior, timeManagement, price } = ratings;
  if (!service || !behavior || !timeManagement || !price) {
    throw new apiError(
      400,
      "All rating categories (service, behavior, timeManagement, price) are required"
    );
  }

  // Validate each rating is between 1-5
  const ratingValues = [service, behavior, timeManagement, price];
  for (const rating of ratingValues) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new apiError(400, "Each rating must be an integer between 1 and 5");
    }
  }

  // Check if booking exists and get service details
  const booking = await Booking.findById(bookingId).populate("service");
  if (!booking) {
    throw new apiError(404, "Booking not found");
  }

  // Verify the booking belongs to the authenticated user
  if (booking.user.toString() !== userId.toString()) {
    throw new apiError(403, "You can only review your own bookings");
  }

  // Check if booking is completed
  if (
    booking.status !== "completed" &&
    !(booking.userCompleted && booking.providerCompleted)
  ) {
    throw new apiError(400, "You can only review completed services");
  }

  // Extract serviceId and providerId from booking
  const serviceId = booking.service._id;
  const providerId = booking.provider;

  // Check if user already reviewed this specific booking
  const existingReview = await Review.findOne({
    userId,
    bookingId,
  });
  if (existingReview) {
    throw new apiError(400, "You have already reviewed this booking");
  }

  // Create review
  const reviewData = {
    serviceId,
    providerId,
    userId,
    ratings: {
      service,
      behavior,
      timeManagement,
      price,
    },
    comment: comment || "",
    bookingId,
  };

  const review = await Review.create(reviewData);

  // Update service's rating statistics
  await updateServiceRatings(serviceId);

  // Update provider's overall rating statistics
  await updateProviderRatings(providerId);

  // Populate the review with user, provider, and service details
  const populatedReview = await Review.findById(review._id)
    .populate("userId", "fullname avatar")
    .populate("providerId", "fullname avatar")
    .populate("serviceId", "name description");

  return res
    .status(201)
    .json(new apiResponse(201, populatedReview, "Review created successfully"));
});

// Get reviews for a specific service
const getServiceReviews = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { page = 1, limit = 10, rating } = req.query;

  // Build filter
  const filter = { serviceId, status: "active" };
  if (rating) {
    const ratingNum = parseInt(rating);
    // Filter by overall rating rounded to nearest integer
    filter.overallRating = { $gte: ratingNum - 0.5, $lt: ratingNum + 0.5 };
  }

  // Get reviews with pagination
  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: "userId", select: "fullname avatar" },
      { path: "providerId", select: "fullname avatar" },
      { path: "serviceId", select: "name description" },
    ],
  };

  const reviews = await Review.paginate(filter, options);

  // Get service rating statistics
  const stats = await Review.getServiceStats(serviceId);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        reviews: reviews.docs,
        pagination: {
          currentPage: reviews.page,
          totalPages: reviews.totalPages,
          totalReviews: reviews.totalDocs,
          hasNextPage: reviews.hasNextPage,
          hasPrevPage: reviews.hasPrevPage,
        },
        stats,
      },
      "Service reviews retrieved successfully"
    )
  );
});

// Get reviews for a provider (all their services combined)
const getProviderReviews = asyncHandler(async (req, res) => {
  const { providerId } = req.params;
  const { page = 1, limit = 10, rating } = req.query;

  // Build filter
  const filter = { providerId, status: "active" };
  if (rating) {
    const ratingNum = parseInt(rating);
    // Filter by overall rating rounded to nearest integer
    filter.overallRating = { $gte: ratingNum - 0.5, $lt: ratingNum + 0.5 };
  }

  // Get reviews with pagination
  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: [
      { path: "userId", select: "fullname avatar" },
      { path: "providerId", select: "fullname avatar" },
    ],
  };

  const reviews = await Review.paginate(filter, options);

  // Get provider rating statistics
  const stats = await Review.getProviderStats(providerId);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        reviews: reviews.docs,
        pagination: {
          currentPage: reviews.page,
          totalPages: reviews.totalPages,
          totalReviews: reviews.totalDocs,
          hasNextPage: reviews.hasNextPage,
          hasPrevPage: reviews.hasPrevPage,
        },
        stats,
      },
      "Provider reviews retrieved successfully"
    )
  );
});

// Helper function to update service ratings
const updateServiceRatings = async (serviceId) => {
  const stats = await Review.getServiceStats(serviceId);

  await ProviderService.findByIdAndUpdate(serviceId, {
    averageRating: stats.averageRating || 0,
    totalReviews: stats.totalReviews || 0,
  });
};

// Helper function to update provider ratings
const updateProviderRatings = async (providerId) => {
  const stats = await Review.getProviderStats(providerId);

  await Provider.findByIdAndUpdate(providerId, {
    averageRating: stats.averageRating || 0,
    totalReviews: stats.totalReviews || 0,
  });
};

export { createReview, getProviderReviews, getServiceReviews };

// Public: get top highly-rated reviews across all providers/services
const getTopReviews = asyncHandler(async (req, res) => {
  // Return top 9 active reviews ordered by overallRating desc then recent
  const reviews = await Review.find({ status: "active" })
    .sort({ overallRating: -1, createdAt: -1 })
    .limit(12)
    .populate("userId", "fullname avatar")
    .lean();

  const result = reviews.map((r) => ({
    overallRating: r.overallRating,
    fullname: r.userId?.fullname || null,
    avatar: r.userId?.avatar || null,
    comment: r.comment || "",
  }));

  return res
    .status(200)
    .json(new apiResponse(200, { reviews: result }, "Top reviews retrieved"));
});

export { getTopReviews };
