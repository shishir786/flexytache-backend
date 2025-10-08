import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { PointsConfig } from "./schema/pointsConfig.model.js";

// Get current points configuration (Admin only)
const getPointsConfig = asyncHandler(async (req, res) => {
  const adminRole = req.user?.role;

  if (adminRole !== "admin") {
    throw new apiError(403, "Only admins can access points configuration");
  }

  const config = await PointsConfig.findOne({ isActive: true }).populate(
    "lastUpdatedBy",
    "fullname email"
  );

  if (!config) {
    // Return default configuration if none exists
    const defaultConfig = {
      costPerPoint: 0.1,
      currency: "EUR",
      packages: [
        {
          id: 1,
          points: 5,
          cost: 5,
          bonusLogic: "No bonus",
          bonusPoints: 0,
          popular: false,
        },
        {
          id: 2,
          points: 100,
          cost: 95,
          bonusLogic: "+5% extra",
          bonusPoints: 5,
          popular: false,
        },
        {
          id: 3,
          points: 500,
          cost: 450,
          bonusLogic: "+10% extra",
          bonusPoints: 50,
          popular: true,
        },
      ],
      allowManualAdjustments: true,
      adjustmentReasons: [
        "Referral",
        "Bonus",
        "Refund",
        "Promotion",
        "Customer Service",
      ],
    };

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          defaultConfig,
          "Default points configuration retrieved"
        )
      );
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        config,
        "Points configuration retrieved successfully"
      )
    );
});

// Update points configuration (Admin only)
const updatePointsConfig = asyncHandler(async (req, res) => {
  const adminRole = req.user?.role;
  const adminId = req.user?._id;

  if (adminRole !== "admin") {
    throw new apiError(403, "Only admins can update points configuration");
  }

  const {
    costPerPoint,
    currency,
    packages,
    allowManualAdjustments,
    adjustmentReasons,
  } = req.body;

  // Validation
  if (costPerPoint && (costPerPoint < 0.01 || costPerPoint > 10)) {
    throw new apiError(400, "Cost per point must be between €0.01 and €10.00");
  }

  if (packages && packages.length === 0) {
    throw new apiError(400, "At least one package must be defined");
  }

  // Validate packages
  if (packages) {
    packages.forEach((pkg, index) => {
      if (!pkg.points || pkg.points < 1) {
        throw new apiError(
          400,
          `Package ${index + 1}: Points must be at least 1`
        );
      }
      if (!pkg.cost || pkg.cost < 0.01) {
        throw new apiError(
          400,
          `Package ${index + 1}: Cost must be at least €0.01`
        );
      }
      // Assign sequential IDs
      pkg.id = index + 1;
    });
  }

  // Deactivate current configuration
  await PointsConfig.updateMany({ isActive: true }, { isActive: false });

  // Create new configuration
  const newConfig = await PointsConfig.create({
    costPerPoint: costPerPoint || 0.1,
    currency: currency || "EUR",
    packages: packages || [],
    allowManualAdjustments:
      allowManualAdjustments !== undefined ? allowManualAdjustments : true,
    adjustmentReasons: adjustmentReasons || [
      "Referral",
      "Bonus",
      "Refund",
      "Promotion",
      "Customer Service",
    ],
    lastUpdatedBy: adminId,
    isActive: true,
  });

  await newConfig.populate("lastUpdatedBy", "fullname email");

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        newConfig,
        "Points configuration updated successfully"
      )
    );
});

// Manual point adjustment (Admin only)
const manualPointAdjustment = asyncHandler(async (req, res) => {
  const adminRole = req.user?.role;

  if (adminRole !== "admin") {
    throw new apiError(403, "Only admins can perform manual point adjustments");
  }

  const { userId, points, reason, userType = "user" } = req.body;

  if (!userId || !points || !reason) {
    throw new apiError(400, "User ID, points amount, and reason are required");
  }

  if (points === 0) {
    throw new apiError(400, "Points amount cannot be zero");
  }

  // Check if manual adjustments are allowed
  const config = await PointsConfig.findOne({ isActive: true });
  if (!config || !config.allowManualAdjustments) {
    throw new apiError(403, "Manual point adjustments are currently disabled");
  }

  // Find user
  let user;
  if (userType === "provider") {
    user = await Provider.findById(userId);
  } else {
    user = await User.findById(userId);
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  // Apply adjustment
  if (points > 0) {
    await user.addPoints(points);
  } else {
    const absPoints = Math.abs(points);
    if (!user.hasEnoughPoints(absPoints)) {
      throw new apiError(
        400,
        "User has insufficient points for this deduction"
      );
    }
    await user.deductPoints(absPoints);
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        userId: user._id,
        newBalance: user.points,
        adjustment: points,
        reason: reason,
      },
      `Manual adjustment applied: ${points > 0 ? "+" : ""}${points} points`
    )
  );
});

// Get points statistics (Admin only)
const getPointsStats = asyncHandler(async (req, res) => {
  const adminRole = req.user?.role;

  if (adminRole !== "admin") {
    throw new apiError(403, "Only admins can access points statistics");
  }

  // Get total points in circulation
  const userPointsSum = await User.aggregate([
    { $group: { _id: null, totalPoints: { $sum: "$points" } } },
  ]);

  const providerPointsSum = await Provider.aggregate([
    { $group: { _id: null, totalPoints: { $sum: "$points" } } },
  ]);

  const totalUserPoints = userPointsSum[0]?.totalPoints || 0;
  const totalProviderPoints = providerPointsSum[0]?.totalPoints || 0;

  // Get user counts
  const totalUsers = await User.countDocuments();
  const totalProviders = await Provider.countDocuments();

  const stats = {
    totalPointsInCirculation: totalUserPoints + totalProviderPoints,
    userPoints: totalUserPoints,
    providerPoints: totalProviderPoints,
    totalUsers,
    totalProviders,
    averageUserPoints:
      totalUsers > 0 ? Math.round(totalUserPoints / totalUsers) : 0,
    averageProviderPoints:
      totalProviders > 0 ? Math.round(totalProviderPoints / totalProviders) : 0,
  };

  return res
    .status(200)
    .json(
      new apiResponse(200, stats, "Points statistics retrieved successfully")
    );
});

// Get commission statistics (Admin only)
const getCommissionStats = asyncHandler(async (req, res) => {
  const adminRole = req.user?.role;

  if (adminRole !== "admin") {
    throw new apiError(403, "Only admins can access commission statistics");
  }

  try {
    const { ProviderBooking } = await import(
      "../providerBookings/schema/providerBooking.model.js"
    );

    // Get all completed bookings with commission data
    const commissionData = await ProviderBooking.aggregate([
      {
        $match: {
          pointsTransferred: true,
          platformCommission: { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          totalCommissionEarned: { $sum: "$platformCommission" },
          totalProviderEarnings: { $sum: "$providerEarnings" },
          totalTransactions: { $sum: 1 },
          averageCommissionRate: { $avg: "$commissionRate" },
          totalBookingValue: { $sum: "$servicePointsPrice" },
        },
      },
    ]);

    // Get commission breakdown by membership type
    const membershipBreakdown = await ProviderBooking.aggregate([
      {
        $match: {
          pointsTransferred: true,
          platformCommission: { $exists: true, $ne: null },
        },
      },
      {
        $lookup: {
          from: "providers",
          localField: "provider",
          foreignField: "_id",
          as: "providerData",
        },
      },
      {
        $unwind: "$providerData",
      },
      {
        $group: {
          _id: "$providerData.isPremiumMember",
          totalCommission: { $sum: "$platformCommission" },
          totalEarnings: { $sum: "$providerEarnings" },
          transactionCount: { $sum: 1 },
          averageCommissionRate: { $avg: "$commissionRate" },
        },
      },
    ]);

    // Get recent commission transactions
    const recentTransactions = await ProviderBooking.find({
      pointsTransferred: true,
      platformCommission: { $exists: true, $ne: null },
    })
      .populate("provider", "fullName isPremiumMember")
      .populate("user", "fullName")
      .populate("service", "title")
      .sort({ pointsTransferredAt: -1 })
      .limit(10)
      .select(
        "servicePointsPrice platformCommission providerEarnings commissionRate pointsTransferredAt"
      );

    const stats = commissionData[0] || {
      totalCommissionEarned: 0,
      totalProviderEarnings: 0,
      totalTransactions: 0,
      averageCommissionRate: 0,
      totalBookingValue: 0,
    };

    // Format membership breakdown
    const formattedBreakdown = {
      premium: membershipBreakdown.find((item) => item._id === true) || {
        totalCommission: 0,
        totalEarnings: 0,
        transactionCount: 0,
        averageCommissionRate: 0.13,
      },
      standard: membershipBreakdown.find((item) => item._id === false) || {
        totalCommission: 0,
        totalEarnings: 0,
        transactionCount: 0,
        averageCommissionRate: 0.15,
      },
    };

    const responseData = {
      overall: {
        totalCommissionEarned: stats.totalCommissionEarned,
        totalProviderEarnings: stats.totalProviderEarnings,
        totalTransactions: stats.totalTransactions,
        totalBookingValue: stats.totalBookingValue,
        averageCommissionRate: `${(stats.averageCommissionRate * 100).toFixed(1)}%`,
        commissionPercentage:
          stats.totalBookingValue > 0
            ? `${((stats.totalCommissionEarned / stats.totalBookingValue) * 100).toFixed(1)}%`
            : "0%",
      },
      membershipBreakdown: {
        premium: {
          ...formattedBreakdown.premium,
          membershipType: "Premium (13% commission)",
          averageCommissionRate: `${(formattedBreakdown.premium.averageCommissionRate * 100).toFixed(1)}%`,
        },
        standard: {
          ...formattedBreakdown.standard,
          membershipType: "Standard (15% commission)",
          averageCommissionRate: `${(formattedBreakdown.standard.averageCommissionRate * 100).toFixed(1)}%`,
        },
      },
      recentTransactions: recentTransactions.map((transaction) => ({
        id: transaction._id,
        provider: transaction.provider.fullName,
        user: transaction.user.fullName,
        service: transaction.service.title,
        membershipType: transaction.provider.isPremiumMember
          ? "Premium"
          : "Standard",
        bookingValue: transaction.servicePointsPrice,
        commission: transaction.platformCommission,
        providerEarnings: transaction.providerEarnings,
        commissionRate: `${transaction.commissionRate * 100}%`,
        transferredAt: transaction.pointsTransferredAt,
      })),
    };

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          responseData,
          "Commission statistics retrieved successfully"
        )
      );
  } catch (error) {
    throw new apiError(
      500,
      `Failed to retrieve commission statistics: ${error.message}`
    );
  }
});

export {
  getCommissionStats,
  getPointsConfig,
  getPointsStats,
  manualPointAdjustment,
  updatePointsConfig,
};
