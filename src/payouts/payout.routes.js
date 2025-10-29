import { Router } from "express";
import {
  requireAnyPermission,
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  addPaymentAccount,
  approveWithdrawal,
  cancelWithdrawalRequest,
  completePayment,
  deletePaymentAccount,
  failPayment,
  // Admin functions
  getAllPayoutRequests,
  getAvailablePaymentMethods,
  // Admin analytics functions
  getMonthlyWithdrawalAnalytics,
  getMyPayoutHistory,
  // Provider payment account functions
  getPaymentAccounts,
  createProviderStripeOnboard,
  getPaymentSettings,
  getPayoutRequestDetails,
  getPayoutStats,
  getPendingWithdrawal,
  // Admin configuration functions
  getPointRate,
  getYearlyWithdrawalSummary,
  rejectWithdrawal,
  // Provider functions
  requestWithdrawal,
  updatePaymentAccount,
  updatePointRate,
} from "./payout.controller.js";

const router = Router();

// =======================================================
// Admin Routes (NO middleware inheritance - define first)
// =======================================================

// Admin payout management routes
router
  .route("/admin/all")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_payments", "view_payments"),
    getAllPayoutRequests
  );

router
  .route("/admin/stats")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getPayoutStats
  );

// Admin Configuration Routes (MUST be before /:payoutId routes)
router
  .route("/admin/point-rate")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_payments", "view_payments"),
    getPointRate
  );

router
  .route("/admin/point-rate")
  .patch(verifyAdminJWT, requirePermission("manage_payments"), updatePointRate);

router
  .route("/admin/settings")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_payments", "view_payments"),
    getPaymentSettings
  );

// Admin Analytics Routes (MUST be before /:payoutId routes)
router
  .route("/admin/analytics/monthly")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getMonthlyWithdrawalAnalytics
  );

router
  .route("/admin/analytics/yearly")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_analytics", "manage_payments"),
    getYearlyWithdrawalSummary
  );

// Admin payout routes with parameters (MUST be AFTER specific routes)
router
  .route("/admin/:payoutId")
  .get(
    verifyAdminJWT,
    requireAnyPermission("manage_payments", "view_payments"),
    getPayoutRequestDetails
  );

router
  .route("/admin/:payoutId/approve")
  .patch(
    verifyAdminJWT,
    requirePermission("manage_payments"),
    approveWithdrawal
  );

router
  .route("/admin/:payoutId/reject")
  .patch(
    verifyAdminJWT,
    requirePermission("manage_payments"),
    rejectWithdrawal
  );

// Frontend Stripe integration routes
router
  .route("/admin/:payoutId/complete")
  .patch(verifyAdminJWT, requirePermission("manage_payments"), completePayment);

router
  .route("/admin/:payoutId/fail")
  .patch(verifyAdminJWT, requirePermission("manage_payments"), failPayment);

// =======================================================
// Provider Routes (Apply middleware only to these routes)
// =======================================================

// Provider withdrawal management (with provider auth)
router.route("/request").post(verifyJWT, requestWithdrawal);
router.route("/my-history").get(verifyJWT, getMyPayoutHistory);
router.route("/pending").get(verifyJWT, getPendingWithdrawal);
router.route("/:payoutId/cancel").delete(verifyJWT, cancelWithdrawalRequest);

// Provider payment account management (with provider auth)
router.route("/payment-accounts").get(verifyJWT, getPaymentAccounts);
router.route("/payment-accounts").post(verifyJWT, addPaymentAccount);
router
  .route("/payment-accounts/stripe/onboard")
  .post(verifyJWT, createProviderStripeOnboard);
router
  .route("/payment-accounts/:accountId")
  .patch(verifyJWT, updatePaymentAccount);
router
  .route("/payment-accounts/:accountId")
  .delete(verifyJWT, deletePaymentAccount);
router.route("/available-methods").get(verifyJWT, getAvailablePaymentMethods);

export default router;
