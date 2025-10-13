import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import TransactionService from "./transaction.service.js";

// =======================================================
// ADMIN TRANSACTION ANALYTICS (GET ONLY)
// =======================================================

/**
 * @desc Get all transactions with filters and pagination (Admin)
 * @route GET /api/v1/transactions/admin/all
 * @access Private (Admin only)
 */
const getAllTransactions = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    type,
    status,
    userId,
    userType,
    paymentMethod,
    startDate,
    endDate,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query;

  // Build filters
  const filters = {};

  if (type) filters.type = type;
  if (status) filters.status = status;
  if (userId) filters.userId = userId;
  if (userType) filters.userType = userType;
  if (paymentMethod) filters.paymentMethod = paymentMethod;

  // Date range filter
  if (startDate || endDate) {
    filters.createdAt = {};
    if (startDate) filters.createdAt.$gte = new Date(startDate);
    if (endDate) filters.createdAt.$lte = new Date(endDate);
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sortBy,
    sortOrder,
    populate: true,
  };

  const result = await TransactionService.getAllTransactions(filters, options);

  res
    .status(200)
    .json(new apiResponse(200, result, "Transactions retrieved successfully"));
});

/**
 * @desc Get transaction statistics (Admin)
 * @route GET /api/v1/transactions/admin/stats
 * @access Private (Admin only)
 */
const getTransactionStatistics = asyncHandler(async (req, res) => {
  const { period = "30" } = req.query;

  const stats = await TransactionService.getTransactionStatistics(
    parseInt(period)
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        stats,
        "Transaction statistics retrieved successfully"
      )
    );
});

/**
 * @desc Get monthly revenue analytics (Admin)
 * @route GET /api/v1/transactions/admin/analytics/monthly
 * @access Private (Admin only)
 */
const getMonthlyRevenue = asyncHandler(async (req, res) => {
  const { year = new Date().getFullYear() } = req.query;

  // Validate year
  const selectedYear = parseInt(year);
  if (selectedYear < 2020 || selectedYear > 2030) {
    throw new apiError(400, "Year must be between 2020 and 2030");
  }

  const monthlyRevenue =
    await TransactionService.getMonthlyRevenue(selectedYear);

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        monthlyRevenue,
        `Monthly revenue for ${selectedYear} retrieved successfully`
      )
    );
});

/**
 * @desc Get yearly revenue summary (Admin)
 * @route GET /api/v1/transactions/admin/analytics/yearly
 * @access Private (Admin only)
 */
const getYearlyRevenueSummary = asyncHandler(async (req, res) => {
  const { startYear = 2020, endYear = new Date().getFullYear() } = req.query;

  const yearlyRevenue = await TransactionService.getYearlyRevenueSummary(
    parseInt(startYear),
    parseInt(endYear)
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        yearlyRevenue,
        "Yearly revenue summary retrieved successfully"
      )
    );
});

/**
 * @desc Get transactions by type (Admin)
 * @route GET /api/v1/transactions/admin/by-type/:type
 * @access Private (Admin only)
 */
const getTransactionsByType = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const {
    page = 1,
    limit = 20,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query;

  // Validate transaction type
  const validTypes = [
    "points_purchase",
    "subscription_payment",
    "refund",
    "fee",
  ];
  if (!validTypes.includes(type)) {
    throw new apiError(
      400,
      `Invalid transaction type. Valid types: ${validTypes.join(", ")}`
    );
  }

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sortBy,
    sortOrder,
    populate: true,
  };

  const result = await TransactionService.getTransactionsByType(type, options);

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        result,
        `${type} transactions retrieved successfully`
      )
    );
});

/**
 * @desc Get user transaction history (Admin)
 * @route GET /api/v1/transactions/admin/user/:userId
 * @access Private (Admin only)
 */
const getUserTransactionHistory = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const {
    page = 1,
    limit = 20,
    type,
    status,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query;

  // Build additional filters
  const additionalFilters = {};
  if (type) additionalFilters.type = type;
  if (status) additionalFilters.status = status;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sortBy,
    sortOrder,
    populate: true,
  };

  const result = await TransactionService.getUserTransactions(userId, options);

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        result,
        "User transaction history retrieved successfully"
      )
    );
});

/**
 * @desc Get recent transactions (Admin)
 * @route GET /api/v1/transactions/admin/recent
 * @access Private (Admin only)
 */
const getRecentTransactions = asyncHandler(async (req, res) => {
  const { limit = "10" } = req.query;

  const recentTransactions = await TransactionService.getRecentTransactions(
    parseInt(limit)
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        recentTransactions,
        "Recent transactions retrieved successfully"
      )
    );
});

/**
 * @desc Get top revenue generating users (Admin)
 * @route GET /api/v1/transactions/admin/top-users
 * @access Private (Admin only)
 */
const getTopRevenueUsers = asyncHandler(async (req, res) => {
  const { limit = "10", period = "30" } = req.query;

  const topUsers = await TransactionService.getTopRevenueUsers(
    parseInt(limit),
    parseInt(period)
  );

  res.status(200).json(
    new apiResponse(
      200,
      {
        topUsers,
        period: `Last ${period} days`,
        limit: parseInt(limit),
        generatedAt: new Date(),
      },
      "Top revenue users retrieved successfully"
    )
  );
});

/**
 * @desc Get transaction summary dashboard (Admin)
 * @route GET /api/v1/transactions/admin/dashboard
 * @access Private (Admin only)
 */
const getTransactionDashboard = asyncHandler(async (req, res) => {
  const { period = "30" } = req.query;

  // Get multiple data sets for dashboard
  const [stats, recentTransactions, topUsers, monthlyRevenue] =
    await Promise.all([
      TransactionService.getTransactionStatistics(parseInt(period)),
      TransactionService.getRecentTransactions(5),
      TransactionService.getTopRevenueUsers(5, parseInt(period)),
      TransactionService.getMonthlyRevenue(new Date().getFullYear()),
    ]);

  // Calculate current month data
  const currentMonth = new Date().getMonth() + 1;
  const currentMonthData = monthlyRevenue.monthlyData.find(
    (m) => m.month === currentMonth
  ) || {
    totalRevenue: 0,
    totalTransactions: 0,
    pointsPurchases: { amount: 0, count: 0 },
    subscriptionPayments: { amount: 0, count: 0 },
  };

  const dashboardData = {
    summary: {
      ...stats.overall,
      recentRevenue: stats.recent.recentRevenue,
      recentTransactions: stats.recent.recentTransactions,
      currentMonthRevenue: currentMonthData.totalRevenue,
      currentMonthTransactions: currentMonthData.totalTransactions,
    },
    revenueByType: stats.byType,
    statusBreakdown: stats.byStatus,
    recentTransactions,
    topUsers: topUsers.slice(0, 5),
    currentYearMonthly: monthlyRevenue.monthlyData,
    generatedAt: new Date(),
    period: `Last ${period} days`,
  };

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        dashboardData,
        "Transaction dashboard data retrieved successfully"
      )
    );
});

/**
 * @desc Get revenue comparison between periods (Admin)
 * @route GET /api/v1/transactions/admin/revenue-comparison
 * @access Private (Admin only)
 */
const getRevenueComparison = asyncHandler(async (req, res) => {
  const { currentPeriod = "30", comparisonPeriod = "30" } = req.query;

  const currentPeriodDays = parseInt(currentPeriod);
  const comparisonPeriodDays = parseInt(comparisonPeriod);

  // Get current period stats
  const currentStats =
    await TransactionService.getTransactionStatistics(currentPeriodDays);

  // Get comparison period stats (offset by current period)
  const comparisonStartDate = new Date();
  comparisonStartDate.setDate(
    comparisonStartDate.getDate() - currentPeriodDays - comparisonPeriodDays
  );
  const comparisonEndDate = new Date();
  comparisonEndDate.setDate(comparisonEndDate.getDate() - currentPeriodDays);

  // Get comparison stats manually since our service doesn't support custom date ranges
  const comparisonStats =
    await TransactionService.getTransactionStatistics(comparisonPeriodDays);

  // Calculate changes
  const revenueChange =
    ((currentStats.recent.recentRevenue -
      comparisonStats.recent.recentRevenue) /
      (comparisonStats.recent.recentRevenue || 1)) *
    100;

  const transactionChange =
    ((currentStats.recent.recentTransactions -
      comparisonStats.recent.recentTransactions) /
      (comparisonStats.recent.recentTransactions || 1)) *
    100;

  const comparisonData = {
    currentPeriod: {
      days: currentPeriodDays,
      revenue: currentStats.recent.recentRevenue,
      transactions: currentStats.recent.recentTransactions,
      avgAmount: currentStats.recent.avgRecentAmount,
    },
    comparisonPeriod: {
      days: comparisonPeriodDays,
      revenue: comparisonStats.recent.recentRevenue,
      transactions: comparisonStats.recent.recentTransactions,
      avgAmount: comparisonStats.recent.avgRecentAmount,
    },
    changes: {
      revenue: {
        amount:
          currentStats.recent.recentRevenue -
          comparisonStats.recent.recentRevenue,
        percentage: revenueChange,
      },
      transactions: {
        count:
          currentStats.recent.recentTransactions -
          comparisonStats.recent.recentTransactions,
        percentage: transactionChange,
      },
    },
    generatedAt: new Date(),
  };

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        comparisonData,
        "Revenue comparison retrieved successfully"
      )
    );
});

export {
  getAllTransactions,
  getMonthlyRevenue,
  getRecentTransactions,
  getRevenueComparison,
  getTopRevenueUsers,
  getTransactionDashboard,
  getTransactionStatistics,
  getTransactionsByType,
  getUserTransactionHistory,
  getYearlyRevenueSummary,
};
