import { Router } from "express";
import {
  requireAnyPermission,
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  // Provider payment account functions
  getAvailablePaymentMethods,
  createStripeConnectAccount,
  disconnectStripeAccount,
  getPaymentAccounts,
  verifyStripeAccount,
  getStripeAccountInfo,

  // Provider payout functions
  requestWithdrawal,
  getMyPayoutHistory,
  getPendingWithdrawal,
  cancelWithdrawalRequest,

  // Admin payout functions
  getAllPayoutRequests,
  getPayoutRequestDetails,
  approveWithdrawal,
  confirmCheckout,
  rejectWithdrawal,
  completePayment,
  failPayment,
  getPayoutStats,

  // Admin configuration functions
  getPointRate,
  updatePointRate,
  getPaymentSettings,

  // Admin analytics functions
  getMonthlyWithdrawalAnalytics,
  getYearlyWithdrawalSummary,

  // Debug functions
  testAdminAuth,
  testProviderAuth,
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

router
  .route("/admin/:payoutId/confirm-checkout")
  .post(verifyAdminJWT, requirePermission("manage_payments"), confirmCheckout);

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
router.route("/stripe/connect").post(verifyJWT, createStripeConnectAccount);
router.route("/stripe/disconnect").delete(verifyJWT, disconnectStripeAccount);
router.route("/stripe/account-info").get(verifyJWT, getStripeAccountInfo);
router.route("/stripe/verify").get(verifyJWT, verifyStripeAccount);
router.route("/available-methods").get(verifyJWT, getAvailablePaymentMethods);

// Debug routes
router.route("/test-provider-auth").get(verifyJWT, testProviderAuth);

export default router;
