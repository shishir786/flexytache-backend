import { AdminSettings } from "../admin/schema/adminSettings.model.js";
import NotificationService from "../notifications/notification.service.js";
import Stripe from "stripe";
import { Provider } from "../users/schema/provider.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Payout } from "./schema/payout.model.js";

// Get current point to euro conversion rate (admin configurable)
const getPointToEuroRate = async () => {
  try {
    return await AdminSettings.getPointToEuroRate();
  } catch (error) {
    console.error("Error fetching point to euro rate:", error);
    return 1; // Fallback to default rate
  }
};

// =======================================================
// PROVIDER PAYOUT FUNCTIONS
// =======================================================

/**
 * @desc Request withdrawal by provider
 * @route POST /api/payouts/request
 * @access Private (Provider only)
 */
const requestWithdrawal = asyncHandler(async (req, res) => {
  const { requestedPoints, paymentMethod } = req.body;
  // Debug: log the authenticated user context
  console.debug(
    "[payout.requestWithdrawal] req.user:",
    req.user?._id,
    req.user?.role,
    "path:",
    req.method,
    req.originalUrl
  );
  const providerId = req.user._id;

  // Validation
  if (!requestedPoints || requestedPoints < 30) {
    throw new apiError(400, "Minimum withdrawal amount is 30 points");
  }

  if (paymentMethod !== "stripe") {
    throw new apiError(400, "Only Stripe payment method is supported");
  }

  // Get provider details
  const provider = await Provider.findById(providerId);
  if (!provider) {
    console.debug(
      "[payout.getPaymentAccounts] provider not found for id:",
      providerId,
      "requestPath:",
      req.originalUrl
    );
    throw new apiError(404, "Provider not found");
  }

  // Check if provider has enough points
  if (!provider.hasEnoughPoints(requestedPoints)) {
    throw new apiError(
      400,
      `Insufficient points. You have ${provider.points} points, requested ${requestedPoints} points`
    );
  }

  // Validate payment method and provider account
  // Check if provider has connected Stripe account
  if (!provider.hasStripeAccount()) {
    throw new apiError(
      400,
      "Stripe account not found. Please connect your Stripe account first."
    );
  }

  // Check if Stripe account is verified
  if (!provider.isStripeVerified()) {
    throw new apiError(
      400,
      "Your Stripe account is not verified yet. Complete Stripe onboarding before requesting a payout."
    );
  }

  // Check if provider can receive payouts
  if (!provider.canReceivePayouts()) {
    throw new apiError(
      400,
      "Your Stripe account is not ready for payouts. Please complete verification."
    );
  }

  // Check for pending withdrawal requests
  const pendingRequest = await Payout.findOne({
    providerId,
    status: "pending",
  });

  if (pendingRequest) {
    throw new apiError(
      400,
      "You already have a pending withdrawal request. Please wait for it to be processed."
    );
  }

  // Get current conversion rate
  const pointToEuroRate = await getPointToEuroRate();

  // Prepare payment details for Stripe
  const paymentDetails = {
    paymentMethod: "stripe",
    displayName: `${provider.fullname}'s Stripe Account`,
    stripeAccountId: provider.stripeAccountId,
    accountDisplayName: `${provider.fullname}'s Stripe Account`,
  };

  // Create withdrawal request
  const payoutRequest = new Payout({
    providerId,
    requestedPoints,
    pointToEuroRate,
    amountInEuros: requestedPoints * pointToEuroRate,
    paymentMethod,
    paymentDetails,
    providerPointsAtRequest: provider.points,
  });

  await payoutRequest.save();

  // Deduct points from provider (hold them until processed)
  await provider.deductPoints(requestedPoints);

  // Send notification to admins
  await NotificationService.createAdminNotification({
    type: "withdrawal_request",
    title: "New Withdrawal Request",
    message: `${provider.fullname} has requested a withdrawal of ${requestedPoints} points (€${(requestedPoints * pointToEuroRate).toFixed(2)}) via ${paymentMethod}`,
    priority: "high",
    relatedData: {
      payoutId: payoutRequest._id,
      providerId: provider._id,
      providerName: provider.fullname,
      requestedPoints,
      amountInEuros: requestedPoints * pointToEuroRate,
      paymentMethod,
    },
  });

  // Populate the request for response
  await payoutRequest.populate("providerId", "fullname email avatar");

  res
    .status(201)
    .json(
      new apiResponse(
        201,
        payoutRequest,
        "Withdrawal request submitted successfully. You will be notified once it's processed."
      )
    );
});

/**
 * @desc Get provider's withdrawal history
 * @route GET /api/payouts/my-history
 * @access Private (Provider only)
 */
const getMyPayoutHistory = asyncHandler(async (req, res) => {
  const providerId = req.user._id;
  const { page = 1, limit = 10 } = req.query;

  const history = await Payout.find({ providerId })
    .sort({ requestDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate("processedBy", "fullname email")
    .lean();

  const total = await Payout.countDocuments({ providerId });

  res.status(200).json(
    new apiResponse(200, {
      payouts: history,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalRequests: total,
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    })
  );
});

/**
 * @desc Get provider's current pending withdrawal
 * @route GET /api/payouts/pending
 * @access Private (Provider only)
 */
const getPendingWithdrawal = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  const pendingRequest = await Payout.findOne({
    providerId,
    status: "pending",
  }).populate("processedBy", "fullname email");

  res.status(200).json(new apiResponse(200, pendingRequest));
});

/**
 * @desc Cancel pending withdrawal request
 * @route DELETE /api/payouts/:payoutId/cancel
 * @access Private (Provider only)
 */
const cancelWithdrawalRequest = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const providerId = req.user._id;

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    providerId,
    status: "pending",
  });

  if (!payoutRequest) {
    throw new apiError(404, "Pending withdrawal request not found");
  }

  // Get provider and refund points
  const provider = await Provider.findById(providerId);
  await provider.addPoints(payoutRequest.requestedPoints);

  // Update payout status
  payoutRequest.status = "cancelled";
  payoutRequest.processedDate = new Date();
  await payoutRequest.save();

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        payoutRequest,
        "Withdrawal request cancelled successfully. Points have been refunded."
      )
    );
});

// =======================================================
// PROVIDER PAYMENT ACCOUNT FUNCTIONS
// =======================================================

/**
 * @desc Connect existing Stripe account or create new one for provider
 * @route POST /api/payouts/stripe/connect
 * @access Private (Provider only)
 */
const createStripeConnectAccount = asyncHandler(async (req, res) => {
  const providerId = req.user._id;
  const { existingStripeAccountId } = req.body; // Optional: if they have existing account

  console.log("createStripeConnectAccount called with:", {
    providerId,
    existingStripeAccountId,
  });

  // Get provider details
  const provider = await Provider.findById(providerId);
  if (!provider) {
    console.debug(
      "[payout.verifyStripeAccount] provider not found for id:",
      providerId,
      "requestPath:",
      req.originalUrl
    );
    throw new apiError(404, "Provider not found");
  }

  console.log("Provider found:", provider.email, provider.fullname);

  // Check if STRIPE_SECRET_KEY exists
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error("STRIPE_SECRET_KEY not found in environment variables");
    throw new apiError(500, "Stripe configuration error");
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  // Case 1: Provider wants to connect their existing Stripe account
  if (existingStripeAccountId) {
    try {
      // Verify the provided Stripe account exists and get its details
      const stripeAccount = await stripe.accounts.retrieve(
        existingStripeAccountId
      );

      // Check if this Stripe account is already connected to another provider
      const accountAlreadyUsed = await Provider.findOne({
        stripeAccountId: existingStripeAccountId,
        _id: { $ne: providerId },
      });

      if (accountAlreadyUsed) {
        throw new apiError(
          400,
          "This Stripe account is already connected to another provider"
        );
      }

      // If provider already has a different Stripe account, we'll replace it
      if (
        provider.hasStripeAccount() &&
        provider.stripeAccountId !== existingStripeAccountId
      ) {
        console.log(
          `Provider switching from ${provider.stripeAccountId} to ${existingStripeAccountId}`
        );

        // Check for pending withdrawals before allowing account change
        const pendingWithdrawals = await Payout.countDocuments({
          providerId,
          status: "pending",
        });

        if (pendingWithdrawals > 0) {
          throw new apiError(
            400,
            "Cannot change Stripe account while you have pending withdrawal requests. Please cancel or complete them first."
          );
        }
      }

      // Check if this is an account change or new connection
      const wasAccountChange =
        provider.hasStripeAccount() &&
        provider.stripeAccountId !== existingStripeAccountId;

      // Connect the existing account
      provider.connectStripeAccount(existingStripeAccountId, {
        charges_enabled: stripeAccount.charges_enabled,
        payouts_enabled: stripeAccount.payouts_enabled,
        details_submitted: stripeAccount.details_submitted,
      });

      // Save the provider to database
      await provider.save();

      // If account needs onboarding, create account link
      let onboardingUrl = null;
      if (
        !stripeAccount.charges_enabled ||
        !stripeAccount.payouts_enabled ||
        !stripeAccount.details_submitted
      ) {
        try {
          const accountLink = await stripe.accountLinks.create({
            account: existingStripeAccountId,
            refresh_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/refresh`,
            return_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/return`,
            type: "account_onboarding",
          });
          onboardingUrl = accountLink.url;
        } catch (linkErr) {
          console.error("Error creating account link:", linkErr);
        }
      }

      // Create appropriate message
      let message;
      if (wasAccountChange) {
        message = onboardingUrl
          ? "Stripe account changed successfully. Please complete verification for the new account."
          : "Stripe account changed successfully and is fully verified.";
      } else {
        message = onboardingUrl
          ? "Stripe account connected. Please complete verification."
          : "Stripe account connected and verified.";
      }

      return res.status(200).json(
        new apiResponse(200, {
          stripeAccountId: existingStripeAccountId,
          isVerified: provider.isStripeVerified(),
          onboardingUrl,
          accountChanged: wasAccountChange,
          message,
        })
      );
    } catch (stripeErr) {
      console.error("Error connecting existing Stripe account:", stripeErr);
      throw new apiError(400, `Invalid Stripe account: ${stripeErr.message}`);
    }
  }

  // Case 2: Refresh onboarding for existing account in our system
  if (provider.hasStripeAccount()) {
    try {
      const accountLink = await stripe.accountLinks.create({
        account: provider.stripeAccountId,
        refresh_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/refresh`,
        return_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/return`,
        type: "account_onboarding",
      });

      return res.status(200).json(
        new apiResponse(200, {
          onboardingUrl: accountLink.url,
          stripeAccountId: provider.stripeAccountId,
          message: "Onboarding link refreshed for existing account.",
        })
      );
    } catch (stripeErr) {
      console.error("Error refreshing Stripe onboarding link:", stripeErr);
      throw new apiError(500, "Failed to refresh Stripe onboarding link");
    }
  }

  // Case 3: Create new Stripe Express account
  console.log(
    "Creating new Stripe Express account for provider:",
    provider.email
  );
  try {
    const account = await stripe.accounts.create({
      type: "express",
      email: provider.email,
      country: "US", // You may want to make this configurable
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      settings: {
        payouts: { schedule: { interval: "manual" } },
      },
    });

    console.log("Stripe account created successfully:", account.id);

    // Create onboarding link
    console.log("Creating account link with URLs:", {
      refresh_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/refresh`,
      return_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/return`,
    });

    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/refresh`,
      return_url: `${process.env.FRONTEND_URL}/provider/payout/stripe/return`,
      type: "account_onboarding",
    });

    console.log("Account link created successfully:", accountLink.url);

    // Connect the new account to provider
    provider.connectStripeAccount(account.id, {
      charges_enabled: false,
      payouts_enabled: false,
      details_submitted: false,
    });

    // Save the provider to database
    await provider.save();

    console.log("Provider updated successfully with Stripe account");

    res.status(201).json(
      new apiResponse(201, {
        onboardingUrl: accountLink.url,
        stripeAccountId: account.id,
        message: "New Stripe account created. Please complete onboarding.",
      })
    );
  } catch (stripeErr) {
    console.error("Error creating Stripe account:", stripeErr);
    throw new apiError(
      500,
      `Failed to create Stripe account: ${stripeErr.message}`
    );
  }
});

/**
 * @desc Get provider's Stripe account status and available payment methods
 * @route GET /api/payouts/payment-accounts
 * @access Private (Provider only)
 */
const getPaymentAccounts = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  // Get provider with Stripe account info
  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const accounts = [];

  // Add Stripe account if connected
  if (provider.hasStripeAccount()) {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

    try {
      const stripeAccount = await stripe.accounts.retrieve(
        provider.stripeAccountId
      );

      // Update verification status based on Stripe's response
      await provider.connectStripeAccount(provider.stripeAccountId, {
        charges_enabled: stripeAccount.charges_enabled,
        payouts_enabled: stripeAccount.payouts_enabled,
        details_submitted: stripeAccount.details_submitted,
      });

      accounts.push({
        accountType: "stripe",
        stripeAccountId: provider.stripeAccountId,
        displayName: `${provider.fullname}'s Stripe Account`,
        isVerified: provider.isStripeVerified(),
        canReceivePayouts: provider.canReceivePayouts(),
        stripeVerificationStatus: {
          charges_enabled: stripeAccount.charges_enabled,
          payouts_enabled: stripeAccount.payouts_enabled,
          details_submitted: stripeAccount.details_submitted,
          requirements: stripeAccount.requirements,
          isFullyVerified: provider.isStripeVerified(),
        },
        connectedAt: provider.stripeConnectStatus.connectedAt,
        verifiedAt: provider.stripeConnectStatus.verifiedAt,
      });
    } catch (stripeErr) {
      console.error("Error checking Stripe account status:", stripeErr);
      accounts.push({
        accountType: "stripe",
        stripeAccountId: provider.stripeAccountId,
        displayName: `${provider.fullname}'s Stripe Account`,
        isVerified: false,
        canReceivePayouts: false,
        stripeVerificationStatus: {
          error: "Unable to verify account status",
          isFullyVerified: false,
        },
      });
    }
  }

  res.status(200).json(
    new apiResponse(200, {
      accounts,
      totalAccounts: accounts.length,
      hasStripeAccount: provider.hasStripeAccount(),
      isStripeVerified: provider.isStripeVerified(),
    })
  );
});

/**
 * @desc Verify provider's Stripe account status
 * @route GET /api/payouts/stripe/verify
 * @access Private (Provider only)
 */
const verifyStripeAccount = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  // Get provider
  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  if (!provider.hasStripeAccount()) {
    throw new apiError(404, "No Stripe account connected");
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  try {
    const stripeAccount = await stripe.accounts.retrieve(
      provider.stripeAccountId
    );

    // Update provider's Stripe status
    await provider.connectStripeAccount(provider.stripeAccountId, {
      charges_enabled: stripeAccount.charges_enabled,
      payouts_enabled: stripeAccount.payouts_enabled,
      details_submitted: stripeAccount.details_submitted,
    });

    // Save the updated verification status to database
    await provider.save();

    res.status(200).json(
      new apiResponse(200, {
        stripeAccountId: provider.stripeAccountId,
        isVerified: provider.isStripeVerified(),
        canReceivePayouts: provider.canReceivePayouts(),
        charges_enabled: stripeAccount.charges_enabled,
        payouts_enabled: stripeAccount.payouts_enabled,
        details_submitted: stripeAccount.details_submitted,
        requirements: stripeAccount.requirements,
        connectedAt: provider.stripeConnectStatus.connectedAt,
        verifiedAt: provider.stripeConnectStatus.verifiedAt,
      })
    );
  } catch (stripeErr) {
    console.error("Error verifying Stripe account:", stripeErr);
    throw new apiError(
      500,
      `Failed to verify Stripe account: ${stripeErr.message}`
    );
  }
});

/**
 * @desc Disconnect provider's Stripe account
 * @route DELETE /api/payouts/stripe/disconnect
 * @access Private (Provider only)
 */
const disconnectStripeAccount = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  // Get provider
  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  if (!provider.hasStripeAccount()) {
    throw new apiError(400, "No Stripe account connected to disconnect");
  }

  // Check for pending withdrawals
  const pendingWithdrawals = await Payout.countDocuments({
    providerId,
    status: "pending",
  });

  if (pendingWithdrawals > 0) {
    throw new apiError(
      400,
      "Cannot disconnect Stripe account while you have pending withdrawal requests. Please cancel or complete them first."
    );
  }

  const oldStripeAccountId = provider.stripeAccountId;

  // Clear Stripe account information
  provider.stripeAccountId = null;
  provider.stripeConnectStatus = {
    isVerified: false,
    chargesEnabled: false,
    payoutsEnabled: false,
    detailsSubmitted: false,
    connectedAt: null,
    verifiedAt: null,
    lastStatusCheck: null,
  };

  await provider.save();

  res.status(200).json(
    new apiResponse(200, {
      message: "Stripe account disconnected successfully",
      disconnectedAccountId: oldStripeAccountId,
    })
  );
});

/**
 * @desc Get available payment methods for withdrawal
 * @route GET /api/payouts/available-methods
 * @access Private (Provider only)
 */
const getAvailablePaymentMethods = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  // Get provider
  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  const availableMethods = [];

  // Add Stripe if connected and verified
  if (provider.hasStripeAccount()) {
    availableMethods.push({
      accountType: "stripe",
      displayName: `${provider.fullname}'s Stripe Account`,
      isVerified: provider.isStripeVerified(),
      isReady: provider.canReceivePayouts(),
      stripeAccountId: provider.stripeAccountId,
    });
  }

  const currentRate = await getPointToEuroRate();
  const minWithdrawal = await AdminSettings.getSetting(
    "minimum_withdrawal_points",
    30
  );

  res.status(200).json(
    new apiResponse(200, {
      availableMethods,
      hasStripeAccount: provider.hasStripeAccount(),
      isStripeVerified: provider.isStripeVerified(),
      settings: {
        minimumWithdrawalPoints: minWithdrawal,
        pointToEuroRate: currentRate,
        supportedMethods: ["stripe"],
      },
    })
  );
});

// =======================================================
// ADMIN PAYOUT FUNCTIONS
// =======================================================

/**
 * @desc Get all withdrawal requests (Admin)
 * @route GET /api/payouts/admin/all
 * @access Private (Admin only)
 */
const getAllPayoutRequests = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    providerId,
    startDate,
    endDate,
  } = req.query;

  // Build filter
  const filter = {};
  if (status) filter.status = status;
  if (providerId) filter.providerId = providerId;
  if (startDate || endDate) {
    filter.requestDate = {};
    if (startDate) filter.requestDate.$gte = new Date(startDate);
    if (endDate) filter.requestDate.$lte = new Date(endDate);
  }

  const payouts = await Payout.find(filter)
    .sort({ requestDate: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate("providerId", "fullname email avatar location")
    .populate("processedBy", "fullname email")
    .lean();

  const total = await Payout.countDocuments(filter);
  const pendingCount = await Payout.countDocuments({ status: "pending" });

  res.status(200).json(
    new apiResponse(200, {
      payouts,
      stats: {
        total,
        pendingCount,
      },
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalRequests: total,
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    })
  );
});

/**
 * @desc Get payout request details (Admin)
 * @route GET /api/payouts/admin/:payoutId
 * @access Private (Admin only)
 */
const getPayoutRequestDetails = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;

  const payout = await Payout.findById(payoutId)
    .populate("providerId", "fullname email avatar location points")
    .populate("processedBy", "fullname email");

  if (!payout) {
    throw new apiError(404, "Payout request not found");
  }

  res.status(200).json(new apiResponse(200, payout));
});

/**
 * @desc Approve withdrawal request (Admin)
 * @route PATCH /api/payouts/admin/:payoutId/approve
 * @access Private (Admin only)
 */
const approveWithdrawal = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const { adminNotes = "", createCheckout = false } = req.body || {}; // createCheckout: when true, create a Stripe Checkout session for admin (redirect)
  console.debug(
    "[payout.approveWithdrawal] req.admin:",
    req.admin?._id,
    req.admin?.role,
    "path:",
    req.method,
    req.originalUrl
  );
  if (!req.admin) {
    throw new apiError(401, "Admin authentication failed - req.admin is null");
  }

  const adminId = req.admin._id;

  // Allow admin to reject/cancel requests that are still pending or were approved
  // but not yet completed. This prevents situations where an admin approves
  // a payout but forgets/doesn't complete the payment and the provider's
  // points remain deducted indefinitely.
  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: { $in: ["pending", "approved"] },
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Pending or approved payout request not found");
  }

  if (payoutRequest.status === "completed") {
    // Should not happen due to the query above, but guard defensively
    throw new apiError(400, "Cannot reject a completed payout request");
  }

  // Generate transaction reference
  const transactionReference = payoutRequest.generateTransactionReference();

  // Update payout request
  payoutRequest.status = "approved";
  payoutRequest.processedDate = new Date();
  payoutRequest.processedBy = adminId;
  payoutRequest.adminNotes = adminNotes;
  payoutRequest.transactionReference = transactionReference;

  await payoutRequest.save();

  // TODO: Integrate with Stripe for actual payment processing
  // Modified for frontend integration - return payment details for frontend processing
  // Status remains "approved" until frontend completes the payment via Stripe

  // Prepare Stripe payment data for frontend
  const stripePaymentData = {
    amount: Math.round(payoutRequest.amountInEuros * 100), // Convert to cents for Stripe
    currency: "eur",
    paymentMethodTypes:
      payoutRequest.paymentMethod === "stripe" ? ["card"] : ["sepa_debit"],
    metadata: {
      payoutId: payoutRequest._id.toString(),
      providerId: payoutRequest.providerId._id.toString(),
      transactionReference: transactionReference,
    },
  };
  // If the payout is to a Stripe connected account, create a PaymentIntent
  // on the server with transfer_data.destination so the admin can pay by card
  // and Stripe will route funds to the connected account.
  let clientSecret = null;
  if (payoutRequest.paymentMethod === "stripe") {
    try {
      // Use the Stripe account ID stored during the withdrawal request
      const stripeAccountId = payoutRequest.paymentDetails?.stripeAccountId;

      if (!stripeAccountId) {
        throw new Error("Stripe account ID not found in payout request");
      }

      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
        apiVersion: "2022-11-15",
      });

      // If admin requested a Checkout session (redirect flow), create it
      if (createCheckout) {
        // Create a Stripe Checkout Session that routes funds to the connected account
        const successUrl = process.env.ADMIN_DASHBOARD_URL
          ? `${process.env.ADMIN_DASHBOARD_URL}/payouts/complete?session_id={CHECKOUT_SESSION_ID}`
          : `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`;
        const cancelUrl = process.env.ADMIN_DASHBOARD_URL
          ? `${process.env.ADMIN_DASHBOARD_URL}/payouts/cancel`
          : `${process.env.FRONTEND_URL}/payment-cancel`;

        const session = await stripe.checkout.sessions.create({
          payment_method_types: ["card"],
          line_items: [
            {
              price_data: {
                currency: stripePaymentData.currency,
                product_data: {
                  name: `Payout to ${payoutRequest.providerId.fullname}`,
                  description: `Payout of ${payoutRequest.requestedPoints} points`,
                },
                unit_amount: stripePaymentData.amount,
              },
              quantity: 1,
            },
          ],
          mode: "payment",
          payment_intent_data: {
            transfer_data: { destination: stripeAccountId },
            metadata: stripePaymentData.metadata,
            description: `Payout to provider ${payoutRequest.providerId.fullname} - ${payoutRequest.requestedPoints} points`,
          },
          metadata: stripePaymentData.metadata,
          success_url: successUrl,
          cancel_url: cancelUrl,
        });

        // Save Checkout session id for reconciliation
        payoutRequest.stripeCheckoutSessionId = session.id;
        await payoutRequest.save();

        return res.status(200).json(
          new apiResponse(
            200,
            {
              payout: payoutRequest,
              checkout: {
                url: session.url,
                sessionId: session.id,
              },
            },
            "Withdrawal request approved. Admin checkout session created."
          )
        );
      }

      // Default flow: create a PaymentIntent and return client secret for Elements
      const paymentIntent = await stripe.paymentIntents.create({
        amount: stripePaymentData.amount,
        currency: stripePaymentData.currency,
        payment_method_types: ["card"],
        // Route destination to provider's connected account
        transfer_data: {
          destination: stripeAccountId,
        },
        metadata: stripePaymentData.metadata,
        // Add description for clarity
        description: `Payout to provider ${payoutRequest.providerId.fullname} - ${payoutRequest.requestedPoints} points`,
      });

      // Save PaymentIntent id to payout for reconciliation
      payoutRequest.stripePaymentIntentId = paymentIntent.id;
      await payoutRequest.save();

      clientSecret = paymentIntent.client_secret;

      console.log(
        `PaymentIntent created for payout ${payoutId}: ${paymentIntent.id}`
      );
    } catch (stripeErr) {
      console.error("Failed to create PaymentIntent for payout:", stripeErr);
      throw new apiError(
        500,
        `Failed to create Stripe payment: ${stripeErr.message}`
      );
    }
  }

  // Return payment details for frontend Stripe processing (client_secret when available)
  res.status(200).json(
    new apiResponse(
      200,
      {
        payout: payoutRequest,
        stripePaymentIntent: {
          ...stripePaymentData,
          clientSecret,
        },
        paymentAccount: {
          type: payoutRequest.paymentMethod,
          displayName: payoutRequest.paymentDetails.accountDisplayName,
          currency: "EUR",
        },
      },
      "Withdrawal request approved. Ready for payment processing via frontend."
    )
  );
});

/**
 * @desc Reject withdrawal request (Admin)
 * @route PATCH /api/payouts/admin/:payoutId/reject
 * @access Private (Admin only)
 */
const rejectWithdrawal = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const { rejectionReason, adminNotes = "" } = req.body || {}; // Handle undefined req.body
  console.debug(
    "[payout.rejectWithdrawal] req.admin:",
    req.admin?._id,
    req.admin?.role,
    "path:",
    req.method,
    req.originalUrl
  );
  const adminId = req.admin._id;

  // rejectionReason is optional now: admins can quick-reject/cancel without providing a reason

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: "pending",
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Pending payout request not found");
  }

  // Refund points to provider
  const provider = await Provider.findById(payoutRequest.providerId._id);
  await provider.addPoints(payoutRequest.requestedPoints);

  // Update payout request
  payoutRequest.status = "rejected";
  payoutRequest.processedDate = new Date();
  payoutRequest.processedBy = adminId;
  if (rejectionReason) payoutRequest.rejectionReason = rejectionReason;
  payoutRequest.adminNotes = adminNotes;

  await payoutRequest.save();

  // Send notification to provider
  await NotificationService.createProviderNotification(
    payoutRequest.providerId._id,
    "withdrawal_rejected",
    {
      title: "Withdrawal Rejected",
      message: rejectionReason
        ? `Your withdrawal request of ${payoutRequest.requestedPoints} points has been rejected. Reason: ${rejectionReason}`
        : `Your withdrawal request of ${payoutRequest.requestedPoints} points has been rejected by an administrator. Points have been refunded.`,
      priority: "high",
      relatedData: {
        payoutId: payoutRequest._id,
        rejectionReason: rejectionReason || null,
        refundedPoints: payoutRequest.requestedPoints,
      },
    }
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        payoutRequest,
        "Withdrawal request rejected. Points have been refunded to provider."
      )
    );
});

/**
 * @desc Complete payment after successful frontend Stripe processing
 * @route PATCH /api/payouts/admin/:payoutId/complete
 * @access Private (Admin only)
 */
const completePayment = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const { stripePaymentIntentId, adminNotes = "" } = req.body || {};
  console.debug(
    "[payout.completePayment] req.admin:",
    req.admin?._id,
    req.admin?.role,
    "path:",
    req.method,
    req.originalUrl
  );
  if (!req.admin) {
    throw new apiError(401, "Admin authentication failed - req.admin is null");
  }

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: "approved", // Must be approved first via approve endpoint
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Approved payout request not found");
  }

  // Mark as completed with Stripe payment details
  payoutRequest.status = "completed";
  payoutRequest.stripePaymentIntentId = stripePaymentIntentId;
  payoutRequest.completedDate = new Date();
  if (adminNotes) {
    payoutRequest.adminNotes =
      (payoutRequest.adminNotes || "") + " | " + adminNotes;
  }

  await payoutRequest.save();

  // Send notification to provider - payment completed
  await NotificationService.createProviderNotification(
    payoutRequest.providerId._id,
    "withdrawal_approved",
    {
      title: "Withdrawal Completed",
      message: `Your withdrawal request of ${payoutRequest.requestedPoints} points has been processed successfully.`,
      priority: "high",
      relatedData: {
        payoutId: payoutRequest._id,
        transactionReference: payoutRequest.transactionReference,
        amountInEuros: payoutRequest.amountInEuros,
        stripePaymentIntentId: stripePaymentIntentId,
      },
    }
  );

  // Update provider's total payouts (atomic increment)
  try {
    await Provider.findByIdAndUpdate(payoutRequest.providerId._id, {
      $inc: { payouts: payoutRequest.requestedPoints },
    });
    // Create a payout transaction record
    try {
      const TransactionService = (
        await import("../transactions/transaction.service.js")
      ).default;
      await TransactionService.createPayoutTransaction({
        providerId: payoutRequest.providerId._id,
        amountInEuros: payoutRequest.amountInEuros,
        requestedPoints: payoutRequest.requestedPoints,
        pointToEuroRate: payoutRequest.pointToEuroRate,
        payoutId: payoutRequest._id,
        adminId: req.admin?._id || null,
        description: `Payout processed for ${payoutRequest.requestedPoints} points`,
        status: "completed",
        completedAt: payoutRequest.completedDate || new Date(),
      });
    } catch (txErr) {
      console.error("Failed to record payout transaction:", txErr);
    }
  } catch (err) {
    console.error("Failed to update provider payouts tally:", err);
    // Do not fail the request; log and continue
  }

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        payoutRequest,
        "Payment completed successfully via Stripe"
      )
    );
});

/**
 * @desc Confirm a Stripe Checkout session and complete payout (Admin convenience endpoint)
 * @route POST /api/payouts/admin/:payoutId/confirm-checkout
 * @access Private (Admin only)
 * @body { sessionId }
 */
const confirmCheckout = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const { sessionId } = req.body || {};

  if (!req.admin) {
    throw new apiError(401, "Admin authentication failed - req.admin is null");
  }

  if (!sessionId) {
    throw new apiError(400, "sessionId is required");
  }

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: "approved",
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Approved payout request not found");
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2022-11-15",
  });

  try {
    // Retrieve the checkout session and expand the payment_intent
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    const paymentIntent = session.payment_intent;

    if (!paymentIntent) {
      throw new apiError(400, "PaymentIntent not found on checkout session");
    }

    // Check payment status
    const paid =
      paymentIntent.status === "succeeded" || session.payment_status === "paid";

    if (!paid) {
      throw new apiError(400, "Checkout session payment not completed yet");
    }

    // Mark as completed and save payment details
    payoutRequest.status = "completed";
    payoutRequest.stripePaymentIntentId = paymentIntent.id;
    payoutRequest.completedDate = new Date();
    await payoutRequest.save();

    // Send notification to provider
    await NotificationService.createProviderNotification(
      payoutRequest.providerId._id,
      "withdrawal_approved",
      {
        title: "Withdrawal Completed",
        message: `Your withdrawal request of ${payoutRequest.requestedPoints} points has been processed successfully.`,
        priority: "high",
        relatedData: {
          payoutId: payoutRequest._id,
          transactionReference: payoutRequest.transactionReference,
          amountInEuros: payoutRequest.amountInEuros,
          stripePaymentIntentId: paymentIntent.id,
        },
      }
    );

    // Update provider payouts tally and record transaction
    try {
      await Provider.findByIdAndUpdate(payoutRequest.providerId._id, {
        $inc: { payouts: payoutRequest.requestedPoints },
      });

      try {
        const TransactionService = (
          await import("../transactions/transaction.service.js")
        ).default;
        await TransactionService.createPayoutTransaction({
          providerId: payoutRequest.providerId._id,
          amountInEuros: payoutRequest.amountInEuros,
          requestedPoints: payoutRequest.requestedPoints,
          pointToEuroRate: payoutRequest.pointToEuroRate,
          payoutId: payoutRequest._id,
          adminId: req.admin?._id || null,
          description: `Payout processed for ${payoutRequest.requestedPoints} points via admin checkout`,
          status: "completed",
          completedAt: payoutRequest.completedDate || new Date(),
        });
      } catch (txErr) {
        console.error(
          "Failed to record payout transaction (confirmCheckout):",
          txErr
        );
      }
    } catch (err) {
      console.error(
        "Failed to update provider payouts tally (confirmCheckout):",
        err
      );
    }

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          payoutRequest,
          "Payout completed via checkout session."
        )
      );
  } catch (err) {
    console.error("Error confirming checkout session:", err);
    if (err instanceof apiError) throw err;
    throw new apiError(
      500,
      err.message || "Failed to confirm checkout session"
    );
  }
});

/**
 * @desc Mark payment as failed after frontend Stripe processing failure
 * @route PATCH /api/payouts/admin/:payoutId/fail
 * @access Private (Admin only)
 */
const failPayment = asyncHandler(async (req, res) => {
  const { payoutId } = req.params;
  const { errorMessage, adminNotes = "" } = req.body || {};

  if (!req.admin) {
    throw new apiError(401, "Admin authentication failed - req.admin is null");
  }

  if (!errorMessage) {
    throw new apiError(400, "Error message is required");
  }

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: "approved", // Must be approved first
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Approved payout request not found");
  }

  // Mark as failed and refund points to provider
  const provider = await Provider.findById(payoutRequest.providerId._id);
  await provider.addPoints(payoutRequest.requestedPoints);

  // Update payout status
  payoutRequest.status = "failed";
  payoutRequest.errorMessage = errorMessage;
  payoutRequest.processedDate = new Date();
  if (adminNotes) {
    payoutRequest.adminNotes =
      (payoutRequest.adminNotes || "") + " | " + adminNotes;
  }

  await payoutRequest.save();

  // Send notification to provider - payment failed
  await NotificationService.createProviderNotification(
    payoutRequest.providerId._id,
    "withdrawal_rejected", // Using existing type for consistency
    {
      title: "Withdrawal Payment Failed",
      message: `Your withdrawal request of ${payoutRequest.requestedPoints} points failed during payment processing. Points have been refunded.`,
      priority: "high",
      relatedData: {
        payoutId: payoutRequest._id,
        errorMessage: errorMessage,
        refundedPoints: payoutRequest.requestedPoints,
      },
    }
  );

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        payoutRequest,
        "Payment marked as failed. Points have been refunded to provider."
      )
    );
});

/**
 * @desc Get payout statistics (Admin)
 * @route GET /api/payouts/admin/stats
 * @access Private (Admin only)
 */
const getPayoutStats = asyncHandler(async (req, res) => {
  const { period = "30" } = req.query; // days
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(period));

  const stats = await Payout.aggregate([
    {
      $facet: {
        overall: [
          {
            $group: {
              _id: null,
              totalRequests: { $sum: 1 },
              totalApprovedAmount: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "completed"] },
                    "$amountInEuros",
                    0,
                  ],
                },
              },
              totalPendingAmount: {
                $sum: {
                  $cond: [{ $eq: ["$status", "pending"] }, "$amountInEuros", 0],
                },
              },
            },
          },
        ],
        byStatus: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              totalAmount: { $sum: "$amountInEuros" },
            },
          },
        ],
        recent: [
          {
            $match: {
              requestDate: { $gte: startDate },
            },
          },
          {
            $group: {
              _id: null,
              recentRequests: { $sum: 1 },
              recentAmount: { $sum: "$amountInEuros" },
            },
          },
        ],
      },
    },
  ]);

  res.status(200).json(new apiResponse(200, stats[0]));
});

// =======================================================
// ADMIN CONFIGURATION FUNCTIONS
// =======================================================

/**
 * @desc Get current point to euro rate (Admin)
 * @route GET /api/payouts/admin/point-rate
 * @access Private (Admin only)
 */
const getPointRate = asyncHandler(async (req, res) => {
  const currentRate = await getPointToEuroRate();
  const setting = await AdminSettings.findOne({
    settingKey: "point_to_euro_rate",
  }).populate("lastUpdatedBy", "fullname email");

  res.status(200).json(
    new apiResponse(200, {
      currentRate,
      setting,
      metadata: {
        description: "1 point = X euros",
        minValue: 0.01,
        maxValue: 100,
        step: 0.01,
      },
    })
  );
});

// adminCancelWithdrawal removed - use rejectWithdrawal for admin denial/cancel actions

/**
 * @desc Update point to euro rate (Admin)
 * @route PATCH /api/payouts/admin/point-rate
 * @access Private (Admin only)
 */
const updatePointRate = asyncHandler(async (req, res) => {
  const { rate } = req.body || {}; // Handle undefined req.body
  const adminId = req.admin._id;

  // Validation
  if (!rate || typeof rate !== "number" || rate <= 0) {
    throw new apiError(400, "Rate must be a positive number");
  }

  if (rate < 0.01 || rate > 100) {
    throw new apiError(
      400,
      "Rate must be between 0.01 and 100 euros per point"
    );
  }

  // Update the setting
  const updatedSetting = await AdminSettings.updateSetting(
    "point_to_euro_rate",
    rate,
    adminId,
    {
      settingType: "number",
      description: "Conversion rate from points to euros (1 point = X euros)",
      category: "payments",
      metadata: {
        minValue: 0.01,
        maxValue: 100,
        step: 0.01,
      },
    }
  );

  // Populate the admin info
  await updatedSetting.populate("lastUpdatedBy", "fullname email");

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        updatedSetting,
        `Point to euro rate updated to ${rate} successfully`
      )
    );
});

/**
 * @desc Get all payment settings (Admin)
 * @route GET /api/payouts/admin/settings
 * @access Private (Admin only)
 */
const getPaymentSettings = asyncHandler(async (req, res) => {
  const settings = await AdminSettings.getPaymentSettings();

  // Populate admin info for each setting
  for (let setting of settings) {
    await setting.populate("lastUpdatedBy", "fullname email");
  }

  res.status(200).json(new apiResponse(200, settings));
});

// =======================================================
// ADMIN ANALYTICS FUNCTIONS
// =======================================================

/**
 * @desc Get monthly withdrawal analytics (Admin)
 * @route GET /api/payouts/admin/analytics/monthly
 * @access Private (Admin only)
 */
const getMonthlyWithdrawalAnalytics = asyncHandler(async (req, res) => {
  const { year = new Date().getFullYear() } = req.query;
  const selectedYear = parseInt(year);

  // Validate year
  if (selectedYear < 2020 || selectedYear > 2030) {
    throw new apiError(400, "Year must be between 2020 and 2030");
  }

  const startDate = new Date(selectedYear, 0, 1); // January 1st
  const endDate = new Date(selectedYear + 1, 0, 1); // January 1st of next year

  const monthlyStats = await Payout.aggregate([
    {
      $match: {
        requestDate: {
          $gte: startDate,
          $lt: endDate,
        },
      },
    },
    {
      $group: {
        _id: {
          month: { $month: "$requestDate" },
          status: "$status",
        },
        count: { $sum: 1 },
        totalPoints: { $sum: "$requestedPoints" },
        totalAmount: { $sum: "$amountInEuros" },
      },
    },
    {
      $group: {
        _id: "$_id.month",
        monthData: {
          $push: {
            status: "$_id.status",
            count: "$count",
            totalPoints: "$totalPoints",
            totalAmount: "$totalAmount",
          },
        },
        totalRequests: { $sum: "$count" },
        totalPoints: { $sum: "$totalPoints" },
        totalAmount: { $sum: "$totalAmount" },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);

  // Create a complete 12-month array with proper month names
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
    const monthData = monthlyStats.find((stat) => stat._id === monthNumber);

    if (!monthData) {
      return {
        month: monthNumber,
        monthName,
        totalRequests: 0,
        totalPoints: 0,
        totalAmount: 0,
        byStatus: {
          pending: { count: 0, totalPoints: 0, totalAmount: 0 },
          approved: { count: 0, totalPoints: 0, totalAmount: 0 },
          completed: { count: 0, totalPoints: 0, totalAmount: 0 },
          rejected: { count: 0, totalPoints: 0, totalAmount: 0 },
          cancelled: { count: 0, totalPoints: 0, totalAmount: 0 },
        },
      };
    }

    // Process status data
    const byStatus = {
      pending: { count: 0, totalPoints: 0, totalAmount: 0 },
      approved: { count: 0, totalPoints: 0, totalAmount: 0 },
      completed: { count: 0, totalPoints: 0, totalAmount: 0 },
      rejected: { count: 0, totalPoints: 0, totalAmount: 0 },
      cancelled: { count: 0, totalPoints: 0, totalAmount: 0 },
    };

    monthData.monthData.forEach((statusData) => {
      if (byStatus[statusData.status]) {
        byStatus[statusData.status] = {
          count: statusData.count,
          totalPoints: statusData.totalPoints,
          totalAmount: statusData.totalAmount,
        };
      }
    });

    return {
      month: monthNumber,
      monthName,
      totalRequests: monthData.totalRequests,
      totalPoints: monthData.totalPoints,
      totalAmount: monthData.totalAmount,
      byStatus,
    };
  });

  // Calculate year totals
  const yearTotals = completeMonthlyData.reduce(
    (totals, month) => ({
      totalRequests: totals.totalRequests + month.totalRequests,
      totalPoints: totals.totalPoints + month.totalPoints,
      totalAmount: totals.totalAmount + month.totalAmount,
    }),
    { totalRequests: 0, totalPoints: 0, totalAmount: 0 }
  );

  // Get additional analytics
  const statusSummary = await Payout.aggregate([
    {
      $match: {
        requestDate: {
          $gte: startDate,
          $lt: endDate,
        },
      },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalAmount: { $sum: "$amountInEuros" },
      },
    },
  ]);

  const currentRate = await getPointToEuroRate();

  res.status(200).json(
    new apiResponse(200, {
      year: selectedYear,
      monthlyData: completeMonthlyData,
      yearTotals,
      statusSummary,
      metadata: {
        currentPointToEuroRate: currentRate,
        dataGenerated: new Date(),
        currency: "EUR",
      },
    })
  );
});

/**
 * @desc Get yearly withdrawal summary (Admin)
 * @route GET /api/payouts/admin/analytics/yearly
 * @access Private (Admin only)
 */
const getYearlyWithdrawalSummary = asyncHandler(async (req, res) => {
  const { startYear = 2020, endYear = new Date().getFullYear() } = req.query;

  const yearlyStats = await Payout.aggregate([
    {
      $match: {
        requestDate: {
          $gte: new Date(parseInt(startYear), 0, 1),
          $lt: new Date(parseInt(endYear) + 1, 0, 1),
        },
      },
    },
    {
      $group: {
        _id: { $year: "$requestDate" },
        totalRequests: { $sum: 1 },
        totalPoints: { $sum: "$requestedPoints" },
        totalAmount: { $sum: "$amountInEuros" },
        completedRequests: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        completedAmount: {
          $sum: {
            $cond: [{ $eq: ["$status", "completed"] }, "$amountInEuros", 0],
          },
        },
        pendingRequests: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        rejectedRequests: {
          $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
        },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);

  res.status(200).json(
    new apiResponse(200, {
      yearlyStats,
      totalYears: yearlyStats.length,
      grandTotals: yearlyStats.reduce(
        (totals, year) => ({
          totalRequests: totals.totalRequests + year.totalRequests,
          totalAmount: totals.totalAmount + year.totalAmount,
          completedRequests: totals.completedRequests + year.completedRequests,
          completedAmount: totals.completedAmount + year.completedAmount,
        }),
        {
          totalRequests: 0,
          totalAmount: 0,
          completedRequests: 0,
          completedAmount: 0,
        }
      ),
    })
  );
});

/**
 * @desc Get provider's Stripe account info (for connecting existing account)
 * @route GET /api/payouts/stripe/account-info
 * @access Private (Provider only)
 */
const getStripeAccountInfo = asyncHandler(async (req, res) => {
  const providerId = req.user._id;
  const { stripeAccountId } = req.query;

  if (!stripeAccountId) {
    throw new apiError(400, "Stripe account ID is required");
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  try {
    // Get account details from Stripe
    const account = await stripe.accounts.retrieve(stripeAccountId);

    // Return safe account information
    res.status(200).json(
      new apiResponse(200, {
        accountId: account.id,
        email: account.email,
        country: account.country,
        currency: account.default_currency,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        isVerified:
          account.charges_enabled &&
          account.payouts_enabled &&
          account.details_submitted,
        businessType: account.business_type,
        created: account.created,
      })
    );
  } catch (stripeErr) {
    console.error("Error fetching Stripe account info:", stripeErr);
    throw new apiError(400, `Invalid Stripe account: ${stripeErr.message}`);
  }
});

// Test admin auth (for debugging)
const testAdminAuth = asyncHandler(async (req, res) => {
  res.status(200).json(
    new apiResponse(200, {
      admin: {
        id: req.admin._id,
        email: req.admin.email,
        role: req.admin.role,
      },
      message: "Admin authentication working correctly",
    })
  );
});

// Test provider auth (for debugging)
const testProviderAuth = asyncHandler(async (req, res) => {
  // Get provider with full Stripe details
  const provider = await Provider.findById(req.user._id);

  res.status(200).json(
    new apiResponse(200, {
      provider: {
        id: req.user._id,
        email: req.user.email,
        fullname: req.user.fullname,
        hasStripeAccount: req.user.stripeAccountId ? true : false,
        stripeAccountId: req.user.stripeAccountId,
        // Add detailed Stripe status debugging
        stripeConnectStatus: provider.stripeConnectStatus,
        isStripeVerified: provider.isStripeVerified(),
        canReceivePayouts: provider.canReceivePayouts(),
      },
      environment: {
        hasStripeKey: !!process.env.STRIPE_SECRET_KEY,
        frontendUrl: process.env.FRONTEND_URL,
      },
      message: "Provider authentication working correctly",
    })
  );
});

export {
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

  // Admin debugging
  testAdminAuth,
  testProviderAuth,
};
