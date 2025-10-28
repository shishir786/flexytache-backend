import PaymentService from "./payment-handle.service.js";

import Stripe from "stripe";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";

// --- Stripe ---
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const webhook = process.env.STRIPE_WEBHOOK_SECRET;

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
  const result = await PaymentService.updateOnboardingLinkIntoDb(req.user._id);

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Onboarding link refreshed successfully")
    );
});

// --- Payment Intent ---
const createPaymentIntent = asyncHandler(async (req, res) => {
  const userId = req.user._id;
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
  const userId = req.user._id;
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
    // Prefer the raw buffer captured by the global JSON parser (req.rawBody).
    // If bodyParser.raw() was used on this route it will set req.body to a Buffer
    // — in that case use req.body. As a last resort, if an object is present
    // we'll try to stringify it (this is fragile for signature verification,
    // but avoids throwing when running in non-Stripe testing environments).
    let payload = req.rawBody || req.body;

    if (!payload) {
      throw new apiError(
        400,
        "Raw body not available for webhook signature verification"
      );
    }

    // If payload is an object (already parsed), stringify to pass to constructEvent.
    // constructEvent accepts either string or Buffer.
    if (typeof payload !== "string" && !Buffer.isBuffer(payload)) {
      payload = Buffer.from(JSON.stringify(payload));
    }

    event = stripe.webhooks.constructEvent(payload, signature, webhook);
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
    req.user._id,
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
    req.user._id,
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
