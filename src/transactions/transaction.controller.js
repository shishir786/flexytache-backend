import PDFDocument from "pdfkit";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import TransactionService from "./transaction.service.js";

// Get current authenticated user's transactions (user or provider)
const getMyTransactions = asyncHandler(async (req, res) => {
  if (!req.user || !req.user._id) {
    throw new apiError(401, "User not authenticated");
  }

  const {
    page = 1,
    limit = 20,
    type,
    status,
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query;

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sortBy,
    sortOrder,
    populate: true,
  };

  // userId is the authenticated user's id; userType is determined from role
  const userId = req.user._id;
  const result = await TransactionService.getUserTransactions(userId, options);

  res
    .status(200)
    .json(new apiResponse(200, result, "Transactions retrieved successfully"));
});

// Generate a professional PDF invoice for a transaction and stream it
const getTransactionInvoice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!id) throw new apiError(400, "Transaction id is required");

  const txn = await TransactionService.getTransactionById(id, {
    populate: true,
  });

  if (!txn) throw new apiError(404, "Transaction not found");

  // Admin-only: ensure requester is admin and is allowed to access this invoice
  if (!req.admin || !req.admin._id) {
    throw new apiError(401, "Admin not authenticated");
  }

  // Build invoice data with safe fallbacks
  const invoiceNumber = txn.transactionId || `TXN-${txn._id}`;
  const issuedAt = txn.completedAt || txn.createdAt || new Date();
  const payer = txn.userId || {}; // populated user/provider
  const processedBy = txn.processedBy || {};

  // Create PDF document
  const doc = new PDFDocument({ size: "A4", margin: 40 });

  // Set headers to stream PDF
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=invoice_${invoiceNumber}.pdf`
  );

  // Pipe PDF to response
  doc.pipe(res);

  // Header (brand)
  doc
    .fontSize(18)
    .text("Flexytâche", { align: "left", continued: false })
    .moveDown(0.5);

  doc.fontSize(10).text(`Invoice #: ${invoiceNumber}`);
  doc.text(`Date: ${new Date(issuedAt).toLocaleString()}`);
  doc.text(`Status: ${txn.status}`);
  doc.moveDown(1);

  // Payer and provider info
  doc.fontSize(12).text("Billed To:");
  doc
    .fontSize(10)
    .text(
      payer.fullname || payer.name || payer.email || payer._id || "Unknown"
    );
  if (payer.email) doc.text(payer.email);
  doc.moveDown(0.5);

  doc.fontSize(12).text("Processed By:");
  doc
    .fontSize(10)
    .text(
      processedBy.fullname ||
        processedBy.name ||
        processedBy.email ||
        "Platform"
    );
  doc.moveDown(0.5);

  // Authorization: allow only the admin who processed this transaction or a super_admin
  const requestingAdminId = String(req.admin._id);
  const processorId =
    txn.processedBy && (txn.processedBy._id || txn.processedBy);
  if (
    !(
      req.admin.adminLevel === "super_admin" ||
      String(processorId) === requestingAdminId
    )
  ) {
    throw new apiError(
      403,
      "Forbidden: invoice available only to the admin who processed this transaction"
    );
  }
  doc.moveDown(1);

  // Transaction summary table-like layout
  doc.fontSize(12).text("Transaction Details", { underline: true });
  doc.moveDown(0.5);

  const itemLines = [];

  // Add description + details depending on type
  if (txn.type === "points_purchase") {
    const pts = txn.pointsDetails || {};
    itemLines.push({
      label: "Points Purchased",
      value: `${pts.pointsPurchased || 0}`,
    });
    itemLines.push({
      label: "Points Rate (EUR)",
      value: `${pts.pointsRate || 0}`,
    });
  } else if (txn.type === "subscription_payment") {
    const sub = txn.subscriptionDetails || {};
    itemLines.push({
      label: "Subscription Plan",
      value: `${sub.planType || "-"}`,
    });
    itemLines.push({
      label: "Duration (days)",
      value: `${sub.duration || "-"}`,
    });
  } else if (txn.type === "provider_earnings") {
    const pd = txn.providerDetails || {};
    itemLines.push({
      label: "Points Earned",
      value: `${pd.pointsEarned || 0}`,
    });
  } else if (txn.type === "payout") {
    const pd = txn.payoutDetails || {};
    itemLines.push({
      label: "Requested Points",
      value: `${pd.requestedPoints || 0}`,
    });
    itemLines.push({
      label: "Amount (EUR)",
      value: `€${(pd.amountInEuros || txn.amount || 0).toFixed(2)}`,
    });
    itemLines.push({
      label: "Point to EUR Rate",
      value: `${pd.pointToEuroRate || "-"}`,
    });
  }

  // Common fields
  itemLines.push({ label: "Payment Method", value: txn.paymentMethod || "-" });
  itemLines.push({ label: "Transaction Type", value: txn.type });
  itemLines.push({ label: "Description", value: txn.description || "-" });

  // Render lines
  const labelWidth = 200;
  itemLines.forEach((l) => {
    doc.fontSize(10).text(l.label, { continued: true, width: labelWidth });
    doc.text(String(l.value));
  });

  doc.moveDown(1);

  // Amount breakdown
  doc.fontSize(12).text("Amount Summary", { underline: true });
  doc.moveDown(0.5);
  const gateway =
    (txn.paymentGatewayData && txn.paymentGatewayData.gatewayFee) || 0;
  const net =
    (txn.paymentGatewayData && txn.paymentGatewayData.netAmount) ||
    txn.amount ||
    0;

  doc.fontSize(10).text(`Subtotal: €${(txn.amount || 0).toFixed(2)}`);
  doc.text(`Gateway Fee: €${gateway.toFixed(2)}`);
  doc.text(`Net Amount: €${net.toFixed(2)}`);

  doc.moveDown(2);

  // Footer
  doc
    .fontSize(9)
    .fillColor("gray")
    .text("This is a system generated invoice from DalilaRehan.", {
      align: "center",
    });

  doc.end();
});

// =======================================================
// ADMIN TRANSACTION ANALYTICS (GET ONLY)
// =======================================================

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
    "provider_earnings",
    "payout",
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
  getMyTransactions,
  getRecentTransactions,
  getRevenueComparison,
  getTopRevenueUsers,
  getTransactionDashboard,
  // invoice
  getTransactionInvoice,
  getTransactionsByType,
  getTransactionStatistics,
  getUserTransactionHistory,
  getYearlyRevenueSummary,
};
