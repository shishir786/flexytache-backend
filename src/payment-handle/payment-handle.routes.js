import express from "express";
import bodyParser from "body-parser";
import paymentController from "./payment-handle.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  verifyAdminJWT,
  requireAnyPermission,
} from "../middlewares/adminAuth.middleware.js";

// NOTE: This debug route is temporary and intended to help local/dev reconciliation
// of Stripe Checkout sessions. It triggers server-side reconciliation of a
// session id by calling PaymentService.reconcileCheckoutSession(sessionId).
// Keep it protected (verifyJWT) so only authenticated users can call it.

const router = express.Router();

/*
-------------------------------------
Stripe payment routes (user-only for now)
-------------------------------------
*/

// Create onboarding link (authenticated user)
router.get(
  "/create-onboarding-link",
  verifyJWT,
  paymentController.createConnectedAccountAndOnboardingLink
);

// Refresh onboarding link
router.post(
  "/refresh-onboarding-link",
  verifyJWT,
  paymentController.refreshOnboardingLink
);

// Create payment intent
router.post(
  "/create-payment-intent",
  verifyJWT,
  paymentController.createPaymentIntent
);

// Get payment status
router.get(
  "/payment-status/:paymentIntentId",
  verifyJWT,
  paymentController.getPaymentStatus
);

// Create checkout session
router.post(
  "/create-checkout-session",
  verifyJWT,
  paymentController.createCheckoutSession
);

// -------------------------
// ADMIN: Payment gateway records
// -------------------------
router
  .route("/admin/all")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_payments", "manage_payments"),
    async (req, res, next) => {
      try {
        // dynamic import to avoid circular initialization issues
        const ctrl = await import("./payment-handle.controller.js");
        await ctrl.default.getAllPaymentGateways(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

router
  .route("/admin/download.csv")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_payments", "manage_payments"),
    async (req, res, next) => {
      try {
        const ctrl = await import("./payment-handle.controller.js");
        await ctrl.default.downloadPaymentGatewaysCSV(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

router
  .route("/admin/download.xlsx")
  .get(
    verifyAdminJWT,
    requireAnyPermission("view_payments", "manage_payments"),
    async (req, res, next) => {
      try {
        const ctrl = await import("./payment-handle.controller.js");
        await ctrl.default.downloadPaymentGatewaysXLSX(req, res, next);
      } catch (err) {
        next(err);
      }
    }
  );

// provider-directed checkout route removed (not required)

// Stripe webhook (raw body) - keep public
router.post(
  "/webhook",
  bodyParser.raw({ type: "application/json" }),
  paymentController.handleWebhook
);

// All payment list (authenticated)
router.get(
  "/find_by_all_payment",
  verifyJWT,
  paymentController.find_by_all_payment
);

// My payment history
router.get(
  "/find_my_payment_history",
  verifyJWT,
  paymentController.findByMyPaymentHistory
);
// (debug endpoints removed)

// Completed past events
router.get(
  "/completed_event_past_list",
  verifyJWT,
  paymentController.payableEventPayment
);

// Customer payment history by Stripe customer ID
router.get(
  "/customer/:stripeCustomerId/payments",
  verifyJWT,
  paymentController.getPaymentsByStripeCustomerId
);

// Get Stripe customer details
router.get(
  "/customer/:stripeCustomerId/details",
  verifyJWT,
  paymentController.getStripeCustomerDetails
);

export default router;
