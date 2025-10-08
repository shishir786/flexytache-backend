import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Subscription } from "./schema/subscription.model.js";
import { SubscriptionConfig } from "./schema/subscriptionConfig.model.js";

// Get all subscription configurations (Admin only)
const getAllSubscriptionConfigs = asyncHandler(async (req, res) => {
  const configs = await SubscriptionConfig.find().sort({ userType: 1 });

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        configs,
        "Subscription configurations retrieved successfully"
      )
    );
});

// Update subscription configuration (Admin only)
const updateSubscriptionConfig = asyncHandler(async (req, res) => {
  const { userType } = req.params;
  const { monthlyPrice, currency, durationDays, features, isActive } = req.body;

  if (!["user", "provider"].includes(userType)) {
    throw new apiError(400, "Invalid user type. Must be 'user' or 'provider'");
  }

  const config = await SubscriptionConfig.findOneAndUpdate(
    { userType },
    {
      monthlyPrice,
      currency,
      durationDays,
      features,
      isActive,
      lastUpdatedBy: req.admin._id,
    },
    { new: true, upsert: true, runValidators: true }
  );

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        config,
        "Subscription configuration updated successfully"
      )
    );
});

// Get comprehensive subscription statistics (Admin only)
const getSubscriptionStatistics = asyncHandler(async (req, res) => {
  const { startDate, endDate, userType } = req.query;

  // Build match conditions
  const matchConditions = {};

  if (startDate || endDate) {
    matchConditions.createdAt = {};
    if (startDate) matchConditions.createdAt.$gte = new Date(startDate);
    if (endDate) matchConditions.createdAt.$lte = new Date(endDate);
  }

  if (userType && ["user", "provider"].includes(userType)) {
    matchConditions.userType = userType;
  }

  // Aggregation pipeline for comprehensive statistics
  const stats = await Subscription.aggregate([
    { $match: matchConditions },
    {
      $facet: {
        // Overall statistics
        overall: [
          {
            $group: {
              _id: null,
              totalSubscriptions: { $sum: 1 },
              totalRevenue: { $sum: "$amount" },
              activeSubscriptions: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", "active"] },
                        { $gt: ["$endDate", new Date()] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              expiredSubscriptions: {
                $sum: {
                  $cond: [{ $eq: ["$status", "expired"] }, 1, 0],
                },
              },
              cancelledSubscriptions: {
                $sum: {
                  $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0],
                },
              },
              averageAmount: { $avg: "$amount" },
            },
          },
        ],

        // Statistics by user type
        byUserType: [
          {
            $group: {
              _id: "$userType",
              count: { $sum: 1 },
              revenue: { $sum: "$amount" },
              activeCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", "active"] },
                        { $gt: ["$endDate", new Date()] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              averageAmount: { $avg: "$amount" },
            },
          },
        ],

        // Monthly revenue trend
        monthlyTrend: [
          {
            $group: {
              _id: {
                year: { $year: "$createdAt" },
                month: { $month: "$createdAt" },
              },
              count: { $sum: 1 },
              revenue: { $sum: "$amount" },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ],

        // Status distribution
        statusDistribution: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              percentage: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  // Calculate percentages for status distribution
  const result = stats[0];
  const totalCount = result.overall[0]?.totalSubscriptions || 0;

  if (totalCount > 0) {
    result.statusDistribution = result.statusDistribution.map((item) => ({
      ...item,
      percentage: ((item.count / totalCount) * 100).toFixed(2),
    }));
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        result,
        "Subscription statistics retrieved successfully"
      )
    );
});

// Get all subscriptions with advanced filtering (Admin only)
const getAllSubscriptions = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    status,
    userType,
    startDate,
    endDate,
    search,
  } = req.query;

  // Build filter object
  const filter = {};

  if (status) filter.status = status;
  if (userType && ["user", "provider"].includes(userType)) {
    filter.userType = userType;
  }

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Pagination options
  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: {
      path: "user",
      select: "fullname email mobile",
    },
  };

  // Add search functionality
  if (search) {
    // We'll need to use aggregation for searching in populated fields
    const searchRegex = new RegExp(search, "i");

    const subscriptions = await Subscription.aggregate([
      {
        $lookup: {
          from: filter.userType === "user" ? "users" : "providers",
          localField: "user",
          foreignField: "_id",
          as: "userDetails",
        },
      },
      {
        $match: {
          ...filter,
          $or: [
            { "userDetails.fullname": searchRegex },
            { "userDetails.email": searchRegex },
            { "userDetails.mobile": searchRegex },
            { paymentReference: searchRegex },
          ],
        },
      },
      { $sort: { createdAt: -1 } },
      { $skip: (parseInt(page) - 1) * parseInt(limit) },
      { $limit: parseInt(limit) },
    ]);

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          subscriptions,
          "Subscriptions retrieved successfully"
        )
      );
  } else {
    const subscriptions = await Subscription.paginate(filter, options);

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          subscriptions,
          "Subscriptions retrieved successfully"
        )
      );
  }
});

// Get specific subscription details (Admin only)
const getSubscriptionById = asyncHandler(async (req, res) => {
  const { subscriptionId } = req.params;

  const subscription = await Subscription.findById(subscriptionId).populate(
    "user",
    "fullname email mobile avatar"
  );

  if (!subscription) {
    throw new apiError(404, "Subscription not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        subscription,
        "Subscription details retrieved successfully"
      )
    );
});

// Cancel subscription (Admin only)
const adminCancelSubscription = asyncHandler(async (req, res) => {
  const { subscriptionId } = req.params;
  const { reason, adminNotes } = req.body;

  const subscription = await Subscription.findById(subscriptionId);
  if (!subscription) {
    throw new apiError(404, "Subscription not found");
  }

  if (subscription.status !== "active") {
    throw new apiError(400, "Only active subscriptions can be cancelled");
  }

  // Cancel the subscription
  await subscription.cancel(reason);
  if (adminNotes) {
    subscription.adminNotes = adminNotes;
    await subscription.save();
  }

  // Update user's premium membership status
  const UserModel = subscription.userType === "user" ? User : Provider;
  const user = await UserModel.findById(subscription.user);
  if (user) {
    await user.deactivatePremiumMembership();
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, subscription, "Subscription cancelled successfully")
    );
});

// Get revenue analytics (Admin only)
const getRevenueAnalytics = asyncHandler(async (req, res) => {
  const { period = "monthly", year = new Date().getFullYear() } = req.query;

  let groupStage;

  if (period === "monthly") {
    groupStage = {
      _id: {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
      },
      revenue: { $sum: "$amount" },
      count: { $sum: 1 },
      userRevenue: {
        $sum: {
          $cond: [{ $eq: ["$userType", "user"] }, "$amount", 0],
        },
      },
      providerRevenue: {
        $sum: {
          $cond: [{ $eq: ["$userType", "provider"] }, "$amount", 0],
        },
      },
    };
  } else if (period === "yearly") {
    groupStage = {
      _id: { year: { $year: "$createdAt" } },
      revenue: { $sum: "$amount" },
      count: { $sum: 1 },
      userRevenue: {
        $sum: {
          $cond: [{ $eq: ["$userType", "user"] }, "$amount", 0],
        },
      },
      providerRevenue: {
        $sum: {
          $cond: [{ $eq: ["$userType", "provider"] }, "$amount", 0],
        },
      },
    };
  }

  const analytics = await Subscription.aggregate([
    {
      $match: {
        status: { $in: ["active", "expired"] }, // Only paid subscriptions
        ...(period === "monthly" && {
          createdAt: {
            $gte: new Date(`${year}-01-01`),
            $lt: new Date(`${parseInt(year) + 1}-01-01`),
          },
        }),
      },
    },
    { $group: groupStage },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        analytics,
        "Revenue analytics retrieved successfully"
      )
    );
});

// Initialize default subscription configurations
const initializeDefaultConfigs = asyncHandler(async (req, res) => {
  await SubscriptionConfig.initializeDefaultPricing();

  const configs = await SubscriptionConfig.find();

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        configs,
        "Default subscription configurations initialized successfully"
      )
    );
});

// Update subscription pricing specifically (Admin only)
const updateSubscriptionPricing = asyncHandler(async (req, res) => {
  const { userPricing, providerPricing } = req.body;

  const updates = [];

  // Update user pricing if provided
  if (userPricing && typeof userPricing === "object") {
    const { monthlyPrice, currency = "EUR", durationDays = 30 } = userPricing;

    if (monthlyPrice !== undefined) {
      if (monthlyPrice < 0) {
        throw new apiError(400, "User monthly price cannot be negative");
      }

      const userConfig = await SubscriptionConfig.findOneAndUpdate(
        { userType: "user" },
        {
          monthlyPrice,
          currency,
          durationDays,
          lastUpdatedBy: req.admin._id,
        },
        { new: true, upsert: true, runValidators: true }
      );
      updates.push({ type: "user", config: userConfig });
    }
  }

  // Update provider pricing if provided
  if (providerPricing && typeof providerPricing === "object") {
    const {
      monthlyPrice,
      currency = "EUR",
      durationDays = 30,
    } = providerPricing;

    if (monthlyPrice !== undefined) {
      if (monthlyPrice < 0) {
        throw new apiError(400, "Provider monthly price cannot be negative");
      }

      const providerConfig = await SubscriptionConfig.findOneAndUpdate(
        { userType: "provider" },
        {
          monthlyPrice,
          currency,
          durationDays,
          lastUpdatedBy: req.admin._id,
        },
        { new: true, upsert: true, runValidators: true }
      );
      updates.push({ type: "provider", config: providerConfig });
    }
  }

  if (updates.length === 0) {
    throw new apiError(400, "No valid pricing updates provided");
  }

  return res
    .status(200)
    .json(
      new apiResponse(200, updates, "Subscription pricing updated successfully")
    );
});

// Get current subscription pricing (Admin only)
const getCurrentPricing = asyncHandler(async (req, res) => {
  const userConfig = await SubscriptionConfig.findOne({
    userType: "user",
    isActive: true,
  });
  const providerConfig = await SubscriptionConfig.findOne({
    userType: "provider",
    isActive: true,
  });

  const pricing = {
    user: {
      monthlyPrice: userConfig?.monthlyPrice || 9.99,
      currency: userConfig?.currency || "EUR",
      durationDays: userConfig?.durationDays || 30,
      lastUpdated: userConfig?.updatedAt,
      lastUpdatedBy: userConfig?.lastUpdatedBy,
    },
    provider: {
      monthlyPrice: providerConfig?.monthlyPrice || 5.0,
      currency: providerConfig?.currency || "EUR",
      durationDays: providerConfig?.durationDays || 30,
      lastUpdated: providerConfig?.updatedAt,
      lastUpdatedBy: providerConfig?.lastUpdatedBy,
    },
  };

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        pricing,
        "Current subscription pricing retrieved successfully"
      )
    );
});

export {
  adminCancelSubscription,
  getAllSubscriptionConfigs,
  getAllSubscriptions,
  getCurrentPricing,
  getRevenueAnalytics,
  getSubscriptionById,
  getSubscriptionStatistics,
  initializeDefaultConfigs,
  updateSubscriptionConfig,
  updateSubscriptionPricing,
};
