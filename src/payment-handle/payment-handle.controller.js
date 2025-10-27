import PaymentService from "./payment-handle.service.js";

import Stripe from "stripe";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";

// --- Stripe ---
const stripe = new Stripe(config.stripe_payment_gateway.stripe_secret_key);
const webhook = config.stripe_payment_gateway.stripe_webhook_secret;

// --- Connected Account + Onboarding ---
const createConnectedAccountAndOnboardingLink = asyncHandler(
  async (req, res) => {
    const result =
      await PaymentService.createConnectedAccountAndOnboardingLinkIntoDb(
        req.user
      );

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          { onboardingUrl: result },
          "Onboarding link created successfully"
        )
      );
  }
);

const refreshOnboardingLink = asyncHandler(async (req, res) => {
  const result = await PaymentService.updateOnboardingLinkIntoDb(req.user.id);

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Onboarding link refreshed successfully")
    );
});

// --- Payment Intent ---
const createPaymentIntent = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { price, eventId, description } = req.body;

  const result = await PaymentService.createPaymentIntent(userId, {
    price,
    eventId,
    description,
  });

  return res
    .status(200)
    .json(new apiResponse(200, result, "Payment intent created successfully"));
});

// --- Get Payment Status ---
const getPaymentStatus = asyncHandler(async (req, res) => {
  const { paymentIntentId } = req.params;

  const result = await PaymentService.retrievePaymentStatus(paymentIntentId);

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Payment status retrieved successfully")
    );
});

// --- Checkout Session ---
const createCheckoutSession = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { price, eventId, ticketCount, description } = req.body;

  const result = await PaymentService.createCheckoutSessionForSubscription(
    userId,
    {
      price,
      eventId,
      ticketCount,
      description,
    }
  );

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Checkout session created successfully")
    );
});

// --- Webhook Handler ---
const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (!signature) {
    throw new apiError(400, "Missing stripe signature");
  }

  let event;

  try {
    if (!req.rawBody) {
      throw new apiError(400, "Raw body not available");
    }

    event = stripe.webhooks.constructEvent(req.rawBody, signature, webhook);
  } catch (err) {
    throw new apiError(400, `Webhook Error: ${err.message}`);
  }

  const result = await PaymentService.handleWebhookIntoDb(event);

  return res
    .status(200)
    .json(new apiResponse(200, { received: true, result }, "Webhook received"));
});

// --- Payment History ---
const findByMyPaymentHistory = asyncHandler(async (req, res) => {
  const result = await PaymentService.findByMyPaymentHistoryIntoDb(
    req.user.id,
    req.query
  );

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { received: true, result },
        "Successfully found my payment history"
      )
    );
});

const find_by_all_payment = asyncHandler(async (req, res) => {
  const result = await PaymentService.find_by_all_payment_IntoDb(req.query);

  return res
    .status(200)
    .json(new apiResponse(200, result, "Successfully found all payment data"));
});

const payableEventPayment = asyncHandler(async (req, res) => {
  const result = await PaymentService.payableEventPaymentIntoDb(
    req.user.id,
    req.query
  );

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Successfully found event payment list")
    );
});

const paymentController = {
  createConnectedAccountAndOnboardingLink,
  refreshOnboardingLink,
  createPaymentIntent,
  getPaymentStatus,
  createCheckoutSession,
  handleWebhook,
  find_by_all_payment,
  findByMyPaymentHistory,
  payableEventPayment,
};

export default paymentController;
