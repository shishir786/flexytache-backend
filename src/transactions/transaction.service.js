import { Transaction } from "./schema/transaction.model.js";

class TransactionService {
  /**
   * Create a new transaction record
   * @param {Object} transactionData - Transaction details
   * @returns {Promise<Transaction>} Created transaction
   */
  static async createTransaction(transactionData) {
    try {
      // Ensure internal transactions have a paymentMethod (default to points)
      if (!transactionData.paymentMethod)
        transactionData.paymentMethod = "points";
      const transaction = new Transaction(transactionData);
      await transaction.save();
      return transaction;
    } catch (error) {
      console.error("Error creating transaction:", error);
      throw error;
    }
  }

  /**
   * Create points purchase transaction
   * @param {Object} data - Points purchase details
   * @returns {Promise<Transaction>} Created transaction
   */
  static async createPointsPurchaseTransaction({
    userId,
    userType = "Provider",
    amount,
    pointsPurchased,
    pointsRate,
    previousBalance,
    newBalance,
    paymentMethod,
    stripePaymentId = null,
    gatewayFee = 0,
    description = null,
    status,
    completedAt,
  }) {
    const transactionData = {
      type: "points_purchase",
      userId,
      userType,
      amount,
      paymentMethod,
      pointsDetails: {
        pointsPurchased,
        pointsRate,
        previousBalance,
        newBalance,
      },
      paymentGatewayData: {
        stripePaymentId,
        gatewayFee,
        netAmount: amount - gatewayFee,
      },
      description: description || `Purchase of ${pointsPurchased} points`,
      status:
        status !== undefined
          ? status
          : stripePaymentId
            ? "completed"
            : "pending",
      completedAt:
        status === "completed"
          ? completedAt || new Date()
          : stripePaymentId
            ? new Date()
            : null,
    };

    return await this.createTransaction(transactionData);
  }

  /**
   * Create subscription payment transaction
   * @param {Object} data - Subscription payment details
   * @returns {Promise<Transaction>} Created transaction
   */
  static async createSubscriptionTransaction({
    userId,
    userType = "Provider",
    amount,
    subscriptionId,
    planType,
    duration,
    startDate,
    endDate,
    paymentMethod,
    stripePaymentId = null,
    gatewayFee = 0,
    description = null,
    status,
    completedAt,
  }) {
    const transactionData = {
      type: "subscription_payment",
      userId,
      userType,
      amount,
      paymentMethod,
      subscriptionDetails: {
        subscriptionId,
        planType,
        duration,
        startDate,
        endDate,
      },
      paymentGatewayData: {
        stripePaymentId,
        gatewayFee,
        netAmount: amount - gatewayFee,
      },
      description:
        description || `${planType} subscription payment for ${duration} days`,
      status:
        status !== undefined
          ? status
          : stripePaymentId
            ? "completed"
            : "pending",
      completedAt:
        status === "completed"
          ? completedAt || new Date()
          : stripePaymentId
            ? new Date()
            : null,
    };

    return await this.createTransaction(transactionData);
  }

  /**
   * Create provider earnings transaction when provider receives points for a completed service
   */
  static async createProviderEarningsTransaction({
    providerId,
    userType = "Provider",
    amount = 0,
    pointsEarned = 0,
    previousBalance = 0,
    newBalance = 0,
    bookingId = null,
    providerBookingId = null,
    description = null,
    status = "completed",
    completedAt = new Date(),
  }) {
    const transactionData = {
      type: "provider_earnings",
      userId: providerId,
      userType,
      amount, // amount in EUR equivalent if needed (can be 0)
      providerDetails: {
        pointsEarned,
        previousBalance,
        newBalance,
        bookingId,
        providerBookingId,
      },
      description: description || `Provider earned ${pointsEarned} points`,
      status,
      completedAt,
    };

    return await this.createTransaction(transactionData);
  }

  /**
   * Create points transfer transaction when points move from user to provider
   */
  static async createPointsTransferTransaction({
    userId,
    userType = "User",
    amount = 0,
    previousBalance = 0,
    newBalance = 0,
    bookingId = null,
    providerBookingId = null,
    providerId = null,
    description = null,
    status = "completed",
    completedAt = new Date(),
  }) {
    const transactionData = {
      type: "points_transfer",
      userId,
      userType,
      amount: amount,
      providerDetails: {
        bookingId,
        providerBookingId,
        providerId,
      },
      description: description || `Points transfer for booking ${bookingId}`,
      status,
      completedAt,
    };

    return await this.createTransaction(transactionData);
  }

  /**
   * Create payout transaction when admin completes a payout
   */
  static async createPayoutTransaction({
    providerId,
    amountInEuros,
    requestedPoints,
    pointToEuroRate,
    payoutId,
    adminId = null,
    description = null,
    status = "completed",
    completedAt = new Date(),
  }) {
    const transactionData = {
      type: "payout",
      userId: providerId,
      userType: "Provider",
      amount: amountInEuros,
      payoutDetails: {
        requestedPoints,
        amountInEuros,
        pointToEuroRate,
        payoutId,
      },
      processedBy: adminId,
      description:
        description ||
        `Payout of ${requestedPoints} points (€${amountInEuros.toFixed(2)})`,
      status,
      completedAt,
    };

    return await this.createTransaction(transactionData);
  }

  /**
   * Get all transactions with filters and pagination
   * @param {Object} filters - Query filters
   * @param {Object} options - Pagination and sorting options
   * @returns {Promise<Object>} Transactions with pagination info
   */
  static async getAllTransactions(filters = {}, options = {}) {
    const {
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
      populate = true,
    } = options;

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === "desc" ? -1 : 1 };

    // Build query
    let query = Transaction.find(filters).sort(sort).limit(limit).skip(skip);

    // Add population if requested
    if (populate) {
      query = query
        .populate("userId", "fullname email avatar")
        .populate("subscriptionDetails.subscriptionId", "planType status")
        .populate("processedBy", "fullname email");
    }

    const transactions = await query.lean();
    const total = await Transaction.countDocuments(filters);

    return {
      transactions,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalTransactions: total,
        hasNext: page * limit < total,
        hasPrev: page > 1,
        limit,
      },
    };
  }

  /**
   * Get transaction statistics
   * @param {number} period - Period in days for recent stats
   * @returns {Promise<Object>} Transaction statistics
   */
  static async getTransactionStatistics(period = 30) {
    const stats = await Transaction.getTransactionStats(period);

    // Format the response
    const overall = stats[0].overall[0] || {
      totalRevenue: 0,
      totalTransactions: 0,
      avgTransactionAmount: 0,
    };

    const recent = stats[0].recent[0] || {
      recentRevenue: 0,
      recentTransactions: 0,
      avgRecentAmount: 0,
    };

    const byType = stats[0].byType.reduce((acc, item) => {
      acc[item._id] = {
        revenue: item.revenue,
        count: item.count,
        avgAmount: item.avgAmount,
      };
      return acc;
    }, {});

    const byStatus = stats[0].byStatus.reduce((acc, item) => {
      acc[item._id] = {
        count: item.count,
        totalAmount: item.totalAmount,
      };
      return acc;
    }, {});

    return {
      period: `Last ${period} days`,
      overall,
      recent,
      byType,
      byStatus,
      generatedAt: new Date(),
    };
  }

  /**
   * Get monthly revenue breakdown
   * @param {number} year - Year for the report
   * @returns {Promise<Object>} Monthly revenue data
   */
  static async getMonthlyRevenue(year = new Date().getFullYear()) {
    const monthlyData = await Transaction.getMonthlyRevenue(year);

    // Create a complete 12-month array
    const monthNames = [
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
    ];

    const completeMonthlyData = monthNames.map((monthName, index) => {
      const monthNumber = index + 1;
      const monthData = monthlyData.find((data) => data._id === monthNumber);

      if (!monthData) {
        return {
          month: monthNumber,
          monthName,
          totalRevenue: 0,
          totalTransactions: 0,
          pointsPurchases: { amount: 0, count: 0 },
          subscriptionPayments: { amount: 0, count: 0 },
        };
      }

      // Process transaction types
      const pointsPurchases = monthData.byType.find(
        (t) => t.type === "points_purchase"
      ) || { amount: 0, count: 0, average: 0 };
      const subscriptionPayments = monthData.byType.find(
        (t) => t.type === "subscription_payment"
      ) || { amount: 0, count: 0, average: 0 };

      return {
        month: monthNumber,
        monthName,
        // totalRevenue is defined as sales revenue (points purchases + subscriptions)
        totalRevenue:
          (pointsPurchases.amount || 0) + (subscriptionPayments.amount || 0),
        totalTransactions: monthData.totalTransactions,
        pointsPurchases: {
          amount: pointsPurchases.amount,
          count: pointsPurchases.count,
          average: pointsPurchases.average || 0,
        },
        subscriptionPayments: {
          amount: subscriptionPayments.amount,
          count: subscriptionPayments.count,
          average: subscriptionPayments.average || 0,
        },
      };
    });

    // Calculate year totals
    const yearTotals = completeMonthlyData.reduce(
      (totals, month) => ({
        // totalRevenue aggregates salesRevenue (points + subscriptions)
        totalRevenue: totals.totalRevenue + month.totalRevenue,
        totalTransactions: totals.totalTransactions + month.totalTransactions,
        pointsPurchases: {
          amount: totals.pointsPurchases.amount + month.pointsPurchases.amount,
          count: totals.pointsPurchases.count + month.pointsPurchases.count,
        },
        subscriptionPayments: {
          amount:
            totals.subscriptionPayments.amount +
            month.subscriptionPayments.amount,
          count:
            totals.subscriptionPayments.count +
            month.subscriptionPayments.count,
        },
      }),
      {
        totalRevenue: 0,
        totalTransactions: 0,
        pointsPurchases: { amount: 0, count: 0 },
        subscriptionPayments: { amount: 0, count: 0 },
      }
    );

    return {
      year,
      monthlyData: completeMonthlyData,
      yearTotals,
      currency: "EUR",
      generatedAt: new Date(),
    };
  }

  /**
   * Get yearly revenue summary
   * @param {number} startYear - Start year
   * @param {number} endYear - End year
   * @returns {Promise<Object>} Yearly revenue summary
   */
  static async getYearlyRevenueSummary(
    startYear = 2020,
    endYear = new Date().getFullYear()
  ) {
    const yearlyData = await Transaction.getYearlyRevenueSummary(
      startYear,
      endYear
    );

    const formattedData = yearlyData.map((yearData) => {
      const pointsPurchases = yearData.byType.find(
        (t) => t.type === "points_purchase"
      ) || { amount: 0, count: 0 };
      const subscriptionPayments = yearData.byType.find(
        (t) => t.type === "subscription_payment"
      ) || { amount: 0, count: 0 };

      return {
        year: yearData._id,
        totalRevenue: yearData.yearlyTotal,
        totalTransactions: yearData.totalTransactions,
        pointsPurchases: {
          amount: pointsPurchases.amount,
          count: pointsPurchases.count,
        },
        subscriptionPayments: {
          amount: subscriptionPayments.amount,
          count: subscriptionPayments.count,
        },
        avgTransactionAmount:
          yearData.yearlyTotal / yearData.totalTransactions || 0,
      };
    });

    // Calculate grand totals
    const grandTotals = formattedData.reduce(
      (totals, year) => ({
        totalRevenue: totals.totalRevenue + year.totalRevenue,
        totalTransactions: totals.totalTransactions + year.totalTransactions,
        pointsPurchases: {
          amount: totals.pointsPurchases.amount + year.pointsPurchases.amount,
          count: totals.pointsPurchases.count + year.pointsPurchases.count,
        },
        subscriptionPayments: {
          amount:
            totals.subscriptionPayments.amount +
            year.subscriptionPayments.amount,
          count:
            totals.subscriptionPayments.count + year.subscriptionPayments.count,
        },
      }),
      {
        totalRevenue: 0,
        totalTransactions: 0,
        pointsPurchases: { amount: 0, count: 0 },
        subscriptionPayments: { amount: 0, count: 0 },
      }
    );

    return {
      yearRange: `${startYear}-${endYear}`,
      yearlyData: formattedData,
      grandTotals,
      totalYears: formattedData.length,
      currency: "EUR",
      generatedAt: new Date(),
    };
  }

  /**
   * Get user-specific transaction history
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} User transactions
   */
  static async getUserTransactions(userId, options = {}) {
    const filters = { userId };
    return await this.getAllTransactions(filters, options);
  }

  /**
   * Get single transaction by id with optional population
   */
  static async getTransactionById(id, options = { populate: true }) {
    let query = Transaction.findById(id);
    if (options.populate) {
      query = query
        .populate("userId", "fullname email avatar")
        .populate("processedBy", "fullname email")
        .populate("payoutDetails.payoutId")
        .populate("subscriptionDetails.subscriptionId");
    }
    const txn = await query.lean();
    return txn;
  }

  /**
   * Get transactions by type
   * @param {string} type - Transaction type
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Transactions of specific type
   */
  static async getTransactionsByType(type, options = {}) {
    const filters = { type };
    return await this.getAllTransactions(filters, options);
  }

  /**
   * Get recent transactions
   * @param {number} limit - Number of recent transactions
   * @returns {Promise<Array>} Recent transactions
   */
  static async getRecentTransactions(limit = 10) {
    return await Transaction.find({ status: "completed" })
      .sort({ completedAt: -1 })
      .limit(limit)
      .populate("userId", "fullname email")
      .lean();
  }

  /**
   * Get top revenue generating users
   * @param {number} limit - Number of top users
   * @param {number} period - Period in days
   * @returns {Promise<Array>} Top users by revenue
   */
  static async getTopRevenueUsers(limit = 10, period = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - period);

    return await Transaction.aggregate([
      {
        $match: {
          status: "completed",
          createdAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: "$userId",
          totalRevenue: { $sum: "$amount" },
          transactionCount: { $sum: 1 },
          avgTransactionAmount: { $avg: "$amount" },
          userType: { $first: "$userType" },
        },
      },
      {
        $sort: { totalRevenue: -1 },
      },
      {
        $limit: limit,
      },
      {
        $lookup: {
          from: "providers",
          localField: "_id",
          foreignField: "_id",
          as: "providerInfo",
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "userInfo",
        },
      },
      {
        $addFields: {
          userDetails: {
            $cond: {
              if: { $eq: ["$userType", "Provider"] },
              then: { $arrayElemAt: ["$providerInfo", 0] },
              else: { $arrayElemAt: ["$userInfo", 0] },
            },
          },
        },
      },
      {
        $project: {
          totalRevenue: 1,
          transactionCount: 1,
          avgTransactionAmount: 1,
          userType: 1,
          "userDetails.fullname": 1,
          "userDetails.email": 1,
          "userDetails.avatar": 1,
        },
      },
    ]);
  }
}

export default TransactionService;
