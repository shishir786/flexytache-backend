import { AdminSettings } from "../admin/schema/adminSettings.model.js";
import NotificationService from "../notifications/notification.service.js";
import Stripe from "stripe";
import { Provider } from "../users/schema/provider.model.js";
import { ProviderPaymentAccount } from "../users/schema/providerPaymentAccount.model.js";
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
  const { requestedPoints, paymentMethod, paymentAccountId } = req.body;
  const providerId = req.user._id;

  // Validation
  if (!requestedPoints || requestedPoints < 30) {
    throw new apiError(400, "Minimum withdrawal amount is 30 points");
  }

  if (!["stripe", "bank_transfer", "paypal"].includes(paymentMethod)) {
    throw new apiError(400, "Invalid payment method");
  }

  // Get provider details
  const provider = await Provider.findById(providerId);
  if (!provider) {
    throw new apiError(404, "Provider not found");
  }

  // Check if provider has enough points
  if (!provider.hasEnoughPoints(requestedPoints)) {
    throw new apiError(
      400,
      `Insufficient points. You have ${provider.points} points, requested ${requestedPoints} points`
    );
  }

  // Validate payment account
  let paymentAccount;
  if (paymentAccountId) {
    // Use specific payment account
    paymentAccount = await ProviderPaymentAccount.findOne({
      _id: paymentAccountId,
      providerId,
      accountType: paymentMethod,
      isActive: true,
    });
  } else {
    // Use default payment account for this method
    paymentAccount = await ProviderPaymentAccount.getDefaultAccount(
      providerId,
      paymentMethod
    );
  }

  if (!paymentAccount) {
    throw new apiError(
      400,
      `No ${paymentMethod} payment account found. Please add and verify your payment account first.`
    );
  }

  // Additional enforcement for Stripe accounts: require a connected
  // stripeAccountId and verification before allowing withdrawal requests.
  if (paymentMethod === "stripe") {
    const stripeAccountId = paymentAccount.accountDetails?.stripeAccountId;
    const connectStatus = paymentAccount.accountDetails?.stripeConnectStatus;
    const verifiedFlag = paymentAccount.verificationStatus === "verified";

    if (!stripeAccountId) {
      throw new apiError(
        400,
        "Stripe account not found on your payment account. Please add and onboard your Stripe account first."
      );
    }

    if (!verifiedFlag && connectStatus !== "verified") {
      throw new apiError(
        400,
        "Your Stripe account is not verified yet. Complete Stripe onboarding before requesting a payout."
      );
    }
  }

  if (!paymentAccount.isReadyForWithdrawal()) {
    throw new apiError(
      400,
      `Your ${paymentMethod} account is not complete. Please check your account details.`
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

  // Create withdrawal request
  const payoutRequest = new Payout({
    providerId,
    requestedPoints,
    pointToEuroRate,
    amountInEuros: requestedPoints * pointToEuroRate,
    paymentMethod,
    paymentDetails: {
      paymentAccountId: paymentAccount._id,
      accountDisplayName: paymentAccount.displayName,
      ...paymentAccount.getSafeDetails(),
    },
    providerPointsAtRequest: provider.points,
  });

  await payoutRequest.save();

  // Deduct points from provider (hold them until processed)
  await provider.deductPoints(requestedPoints);

  // Update payment account last used
  paymentAccount.lastUsedAt = new Date();
  await paymentAccount.save();

  // Send notification to admins
  await NotificationService.createAdminNotification({
    type: "withdrawal_request",
    title: "New Withdrawal Request",
    message: `${provider.fullname} has requested a withdrawal of ${requestedPoints} points (€${(requestedPoints * pointToEuroRate).toFixed(2)}) via ${paymentAccount.displayName}`,
    priority: "high",
    relatedData: {
      payoutId: payoutRequest._id,
      providerId: provider._id,
      providerName: provider.fullname,
      requestedPoints,
      amountInEuros: requestedPoints * pointToEuroRate,
      paymentMethod,
      paymentAccountId: paymentAccount._id,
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
 * @desc Get provider's payment accounts
 * @route GET /api/payouts/payment-accounts
 * @access Private (Provider only)
 */
const getPaymentAccounts = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  const accounts = await ProviderPaymentAccount.find({
    providerId,
    isActive: true,
  }).sort({ isDefault: -1, createdAt: -1 });

  const safeAccounts = accounts.map((account) => account.getSafeDetails());

  res.status(200).json(new apiResponse(200, safeAccounts));
});

/**
 * @desc Add new payment account
 * @route POST /api/payouts/payment-accounts
 * @access Private (Provider only)
 */
const addPaymentAccount = asyncHandler(async (req, res) => {
  const { accountType, accountDetails, setAsDefault = false } = req.body;
  const providerId = req.user._id;

  // Validation
  if (!["stripe", "bank_transfer", "paypal"].includes(accountType)) {
    throw new apiError(400, "Invalid account type");
  }

  // Check if account already exists for this type
  const existingAccount = await ProviderPaymentAccount.findOne({
    providerId,
    accountType,
    isActive: true,
  });

  // Create new payment account
  const paymentAccount = new ProviderPaymentAccount({
    providerId,
    accountType,
    accountDetails: {
      ...accountDetails,
      currency: accountDetails.currency || "EUR",
    },
    isDefault: setAsDefault || !existingAccount, // Set as default if it's the first account of this type
    verificationStatus: "verified", // Auto-verify
  });

  // Validate account details
  const validationErrors = paymentAccount.validateAccountDetails();
  if (validationErrors.length > 0) {
    throw new apiError(
      400,
      `Validation errors: ${validationErrors.join(", ")}`
    );
  }

  await paymentAccount.save();

  res
    .status(201)
    .json(
      new apiResponse(
        201,
        paymentAccount.getSafeDetails(),
        "Payment account added successfully and is ready for withdrawals."
      )
    );
});

/**
 * @desc Create a Stripe Express connected account and onboarding link for provider
 * @route POST /api/payouts/payment-accounts/stripe/onboard
 * @access Private (Provider only)
 */
const createProviderStripeOnboard = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  const provider = await Provider.findById(providerId).select("email fullname");
  if (!provider) throw new apiError(404, "Provider not found");

  const stripe = new Stripe(process.env.STRIPE_SECRET, {
    apiVersion: "2022-11-15",
  });

  // Create connected account (Express)
  let account;
  try {
    account = await stripe.accounts.create({
      type: "express",
      email: provider.email,
      country: "US",
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      settings: { payouts: { schedule: { interval: "manual" } } },
    });
  } catch (err) {
    console.error("Failed to create Stripe connected account:", err);
    throw new apiError(
      502,
      `Failed to create Stripe account: ${err?.message || err}`
    );
  }

  // Create onboarding link
  let accountLink;
  try {
    accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.ONBOARDING_REFRESH_URL || process.env.FRONTEND_URL}/onboard/refresh?accountId=${account.id}`,
      return_url: process.env.ONBOARDING_RETURN_URL || process.env.FRONTEND_URL,
      type: "account_onboarding",
    });
  } catch (err) {
    console.error("Failed to create Stripe account link:", err);
    throw new apiError(
      502,
      `Failed to create onboarding link: ${err?.message || err}`
    );
  }

  // Persist ProviderPaymentAccount for this provider
  const paymentAccount = new ProviderPaymentAccount({
    providerId,
    accountType: "stripe",
    accountDetails: {
      stripeAccountId: account.id,
      stripeConnectStatus: "pending",
      currency: "EUR",
    },
    verificationStatus: "pending",
    isDefault: false,
    isActive: true,
  });

  await paymentAccount.save();

  res
    .status(201)
    .json(
      new apiResponse(
        201,
        {
          onboardingUrl: accountLink.url,
          paymentAccount: paymentAccount.getSafeDetails(),
        },
        "Stripe onboarding link created"
      )
    );
});

/**
 * @desc Update payment account
 * @route PATCH /api/payouts/payment-accounts/:accountId
 * @access Private (Provider only)
 */
const updatePaymentAccount = asyncHandler(async (req, res) => {
  const { accountId } = req.params;
  const { accountDetails, setAsDefault } = req.body;
  const providerId = req.user._id;

  const paymentAccount = await ProviderPaymentAccount.findOne({
    _id: accountId,
    providerId,
    isActive: true,
  });

  if (!paymentAccount) {
    throw new apiError(404, "Payment account not found");
  }

  // Only allow updates to active accounts
  if (!paymentAccount.isActive) {
    throw new apiError(400, "Cannot update inactive payment account.");
  }

  // Update account details
  if (accountDetails) {
    paymentAccount.accountDetails = {
      ...paymentAccount.accountDetails,
      ...accountDetails,
    };

    // Validate updated details
    const validationErrors = paymentAccount.validateAccountDetails();
    if (validationErrors.length > 0) {
      throw new apiError(
        400,
        `Validation errors: ${validationErrors.join(", ")}`
      );
    }
  }

  // Update default status
  if (setAsDefault !== undefined) {
    paymentAccount.isDefault = setAsDefault;
  }

  await paymentAccount.save();

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        paymentAccount.getSafeDetails(),
        "Payment account updated successfully"
      )
    );
});

/**
 * @desc Delete payment account
 * @route DELETE /api/payouts/payment-accounts/:accountId
 * @access Private (Provider only)
 */
const deletePaymentAccount = asyncHandler(async (req, res) => {
  const { accountId } = req.params;
  const providerId = req.user._id;

  const paymentAccount = await ProviderPaymentAccount.findOne({
    _id: accountId,
    providerId,
    isActive: true,
  });

  if (!paymentAccount) {
    throw new apiError(404, "Payment account not found");
  }

  // Check if there are pending payouts using this account
  const pendingPayout = await Payout.findOne({
    providerId,
    "paymentDetails.paymentAccountId": accountId,
    status: "pending",
  });

  if (pendingPayout) {
    throw new apiError(
      400,
      "Cannot delete payment account with pending withdrawal requests"
    );
  }

  // Soft delete
  paymentAccount.isActive = false;
  await paymentAccount.save();

  res
    .status(200)
    .json(new apiResponse(200, null, "Payment account deleted successfully"));
});

/**
 * @desc Get available payment methods for withdrawal
 * @route GET /api/payouts/available-methods
 * @access Private (Provider only)
 */
const getAvailablePaymentMethods = asyncHandler(async (req, res) => {
  const providerId = req.user._id;

  const verifiedAccounts =
    await ProviderPaymentAccount.getVerifiedAccounts(providerId);

  const availableMethods = verifiedAccounts.map((account) => ({
    accountId: account._id,
    accountType: account.accountType,
    displayName: account.displayName,
    isDefault: account.isDefault,
    isReady: account.isReadyForWithdrawal(),
  }));

  const currentRate = await getPointToEuroRate();
  const minWithdrawal = await AdminSettings.getSetting(
    "minimum_withdrawal_points",
    30
  );

  res.status(200).json(
    new apiResponse(200, {
      availableMethods,
      settings: {
        minimumWithdrawalPoints: minWithdrawal,
        pointToEuroRate: currentRate,
        supportedMethods: ["stripe", "bank_transfer", "paypal"],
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
  const { adminNotes = "" } = req.body || {}; // Handle undefined req.body

  if (!req.admin) {
    throw new apiError(401, "Admin authentication failed - req.admin is null");
  }

  const adminId = req.admin._id;

  const payoutRequest = await Payout.findOne({
    _id: payoutId,
    status: "pending",
  }).populate("providerId", "fullname email");

  if (!payoutRequest) {
    throw new apiError(404, "Pending payout request not found");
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
  if (
    payoutRequest.paymentMethod === "stripe" &&
    payoutRequest.paymentDetails?.paymentAccountId
  ) {
    try {
      // Try to find the payment account to get connected account id
      const acct = await ProviderPaymentAccount.findById(
        payoutRequest.paymentDetails.paymentAccountId
      );
      const stripeAccountId = acct?.accountDetails?.stripeAccountId;

      if (stripeAccountId) {
        const stripe = new Stripe(process.env.STRIPE_SECRET, {
          apiVersion: "2022-11-15",
        });

        const paymentIntent = await stripe.paymentIntents.create({
          amount: stripePaymentData.amount,
          currency: stripePaymentData.currency,
          payment_method_types: ["card"],
          // Route destination to provider's connected account
          transfer_data: {
            destination: stripeAccountId,
          },
          metadata: stripePaymentData.metadata,
        });

        // Save PaymentIntent id to payout for reconciliation
        payoutRequest.stripePaymentIntentId = paymentIntent.id;
        await payoutRequest.save();

        clientSecret = paymentIntent.client_secret;
      }
    } catch (stripeErr) {
      console.error("Failed to create PaymentIntent for payout:", stripeErr);
      // Don't fail approval if PaymentIntent creation fails; admin can still use
      // manual flow via Stripe Dashboard. We just log and continue.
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
  const adminId = req.admin._id;

  if (!rejectionReason) {
    throw new apiError(400, "Rejection reason is required");
  }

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
  payoutRequest.rejectionReason = rejectionReason;
  payoutRequest.adminNotes = adminNotes;

  await payoutRequest.save();

  // Send notification to provider
  await NotificationService.createProviderNotification(
    payoutRequest.providerId._id,
    "withdrawal_rejected",
    {
      title: "Withdrawal Rejected",
      message: `Your withdrawal request of ${payoutRequest.requestedPoints} points has been rejected. Reason: ${rejectionReason}`,
      priority: "high",
      relatedData: {
        payoutId: payoutRequest._id,
        rejectionReason,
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

export {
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
  testAdminAuth,
  updatePaymentAccount,
  createProviderStripeOnboard,
  updatePointRate,
};
