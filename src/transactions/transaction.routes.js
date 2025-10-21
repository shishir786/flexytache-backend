import { Router } from "express";
import {
  requireAnyPermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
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
} from "./transaction.controller.js";

const router = Router();

// =======================================================
// ADMIN TRANSACTION ROUTES (READ-ONLY)
// =======================================================

// All routes require admin authentication and appropriate permissions
// Using "view_analytics" and "manage_payments" permissions

/**
 * Transaction Dashboard - Overview of all transaction data
 * GET /api/v1/transactions/admin/dashboard
 */
router
  .route("/admin/dashboard")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getTransactionDashboard
  );

/**
 * Transaction Statistics - Overall and recent period stats
 * GET /api/v1/transactions/admin/stats?period=30
 */
router
  .route("/admin/stats")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getTransactionStatistics
  );

/**
 * All Transactions - Paginated list with filters
 * GET /api/v1/transactions/admin/all?page=1&limit=20&type=points_purchase&status=completed
 */
router
  .route("/admin/all")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getAllTransactions
  );

/**
 * Monthly Revenue Analytics - Revenue breakdown by month for a year
 * GET /api/v1/transactions/admin/analytics/monthly?year=2024
 */
router
  .route("/admin/analytics/monthly")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getMonthlyRevenue
  );

/**
 * Yearly Revenue Summary - Multi-year revenue comparison
 * GET /api/v1/transactions/admin/analytics/yearly?startYear=2020&endYear=2024
 */
router
  .route("/admin/analytics/yearly")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getYearlyRevenueSummary
  );

/**
 * Revenue Comparison - Compare current period with previous period
 * GET /api/v1/transactions/admin/revenue-comparison?currentPeriod=30&comparisonPeriod=30
 */
router
  .route("/admin/revenue-comparison")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getRevenueComparison
  );

/**
 * Recent Transactions - Latest completed transactions
 * GET /api/v1/transactions/admin/recent?limit=10
 */
router
  .route("/admin/recent")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getRecentTransactions
  );

/**
 * Top Revenue Users - Users generating most revenue in a period
 * GET /api/v1/transactions/admin/top-users?limit=10&period=30
 */
router
  .route("/admin/top-users")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getTopRevenueUsers
  );

/**
 * Transactions by Type - Filter transactions by specific type
 * GET /api/v1/transactions/admin/by-type/points_purchase
 * GET /api/v1/transactions/admin/by-type/subscription_payment
 */
router
  .route("/admin/by-type/:type")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getTransactionsByType
  );

/**
 * User Transaction History - All transactions for a specific user
 * GET /api/v1/transactions/admin/user/64f7b1234567890abcdef123
 */
router
  .route("/admin/user/:userId")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getUserTransactionHistory
  );

// Authenticated user routes - get own transactions
router.route("/me").get(verifyJWT, async (req, res, next) => {
  // Delegate to controller
  try {
    await (
      await import("./transaction.controller.js")
    ).getMyTransactions(req, res, next);
  } catch (err) {
    next(err);
  }
});

// Invoice download for a specific transaction (authenticated user)

// Admin-only invoice download
router
  .route("/admin/:id/invoice")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    async (req, res, next) => {
      try {
        await (
          await import("./transaction.controller.js")
        ).getTransactionInvoice(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

export default router;
