import NotificationService from "../notifications/notification.service.js";
import TransactionService from "../transactions/transaction.service.js";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { PointsConfig } from "./schema/pointsConfig.model.js";
import PaymentService from "../payment-handle/payment-handle.service.js";
import { PointsTransaction } from "./schema/pointsTransaction.model.js";

const getPointsBalance = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  let user;
  if (userRole === "provider") {
    // include fullname so the API can return the user's name along with points
    user = await Provider.findById(userId).select(
      "fullname isPremiumMember points"
    );
  } else {
    user = await User.findById(userId).select(
      "fullname isPremiumMember points"
    );
  }

  if (!user) {
    console.debug(
      "[points.getPointsBalance] user not found for id:",
      userId,
      "role:",
      userRole,
      "requestPath:",
      req.originalUrl
    );
    throw new apiError(404, "User not found");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        fullname: user.fullname,
        isPremium: user.isPremiumMember,
        points: user.points,
      },
      "Points balance retrieved successfully"
    )
  );
});

const getPointsPricing = asyncHandler(async (req, res) => {
  // Get active pricing configuration from database
  const config = await PointsConfig.findOne({ isActive: true });

  if (!config) {
    throw new apiError(
      404,
      "Points pricing configuration not found. Please contact administrator."
    );
  }

  const pricing = {
    // pointToEuroRate defines how many Euros for 1 Point (e.g., 1 => €1 per point)
    costPerPoint: config.pointToEuroRate,
    pointToEuroRate: config.pointToEuroRate,
    packages: config.packages.map((pkg) => ({
      id: pkg.id,
      points: pkg.points,
      cost: pkg.cost,
      bonus: pkg.bonusPoints,
      bonusLogic: pkg.bonusLogic,
      popular: pkg.popular,
    })),
    currency: config.currency,
  };

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        pricing,
        "Points pricing information retrieved successfully"
      )
    );
});

const purchasePoints = asyncHandler(async (req, res) => {
  const { packageId, paymentMethod = "card" } = req.body;
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  if (!packageId) {
    throw new apiError(400, "Package selection is required");
  }

  // Get active pricing configuration from database
  const config = await PointsConfig.findOne({ isActive: true });
  if (!config) {
    throw new apiError(
      404,
      "Points pricing configuration not found. Please contact administrator."
    );
  }

  // Find the selected package
  const selectedPackage = config.packages.find(
    (pkg) => pkg.id === parseInt(packageId)
  );

  if (!selectedPackage) {
    throw new apiError(400, "Invalid package selected");
  }

  // Get package details
  const basePoints = selectedPackage.points;
  const bonusPoints = selectedPackage.bonusPoints;
  const totalPointsToAdd = basePoints + bonusPoints;
  const totalCost = selectedPackage.cost;

  // Create a server-side transaction and redirect to Stripe Checkout
  const amountCents = Math.round(totalCost * 100);

  // Create pending PointsTransaction
  let tx;
  try {
    tx = await PointsTransaction.create({
      user: userId,
      packageId: selectedPackage.id,
      packagePoints: basePoints,
      bonusPoints: bonusPoints || 0,
      totalPoints: totalPointsToAdd,
      amount: amountCents,
      currency: config.currency || "EUR",
      status: "pending",
    });
    console.info("PointsTransaction created:", tx._id?.toString());
  } catch (err) {
    console.error("Failed to create PointsTransaction:", err);
    throw new apiError(500, "Failed to create Points transaction");
  }

  // Build metadata so webhook can reconcile
  const metadata = {
    pointsTransactionId: tx._id.toString(),
    userId: userId.toString(),
    packageId: selectedPackage.id.toString(),
  };

  // Ask PaymentService to create a Checkout session for this transaction
  // Use the generic checkout session creator so we persist a payment record
  // and include robust metadata that the webhook will use to reconcile.
  const sessionResult =
    await PaymentService.createCheckoutSessionForSubscription(userId, {
      price: totalCost,
      currency: config.currency || "EUR",
      productName: `${selectedPackage.points} Points${selectedPackage.bonusPoints ? ` (+${selectedPackage.bonusPoints} bonus)` : ""}`,
      // description: `${selectedPackage.points} points${selectedPackage.bonusPoints ? ` + ${selectedPackage.bonusPoints} bonus` : ""}`,
      // metadata,
      description: `Point Purchase: ${basePoints} points`,
      // Let payment helper construct success/cancel URLs so they include
      // the proper {CHECKOUT_SESSION_ID} placeholder and returnTo param.
      returnTo: "/payments",
    });

  tx.stripeSessionId = sessionResult.sessionId;
  await tx.save();

  try {
    // Log only the fields we need for troubleshooting: tx id, stripe session id and checkout url
    console.info("Points purchase initiated", {
      txId: tx._id?.toString?.(),
      stripeSessionId: sessionResult.sessionId,
      sessionUrl: sessionResult.checkoutUrl,
      metadata: sessionResult?.raw?.metadata || null,
    });
  } catch (e) {
    // ignore
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        sessionUrl: sessionResult.checkoutUrl,
        sessionId: sessionResult.sessionId,
      },
      "Redirect to Stripe Checkout"
    )
  );
});

const transferPointsWithCommission = asyncHandler(async (req, res) => {
  const { providerBookingId } = req.body;
  const userId = req.user?._id;

  if (!providerBookingId) {
    throw new apiError(400, "Provider booking ID is required");
  }

  const { ProviderBooking } = await import(
    "../providerBookings/schema/providerBooking.model.js"
  );

  const providerBooking = await ProviderBooking.findById(providerBookingId)
    .populate("provider", "isPremiumMember fullName")
    .populate("user", "fullName points");

  if (!providerBooking) {
    throw new apiError(404, "Provider booking not found");
  }

  const isUser = providerBooking.user._id.toString() === userId.toString();
  const isProvider =
    providerBooking.provider._id.toString() === userId.toString();

  if (!isUser && !isProvider) {
    throw new apiError(403, "Not authorized to process this booking payment");
  }

  if (providerBooking.pointsTransferred) {
    throw new apiError(
      400,
      "Points have already been transferred for this booking"
    );
  }

  if (!providerBooking.userCompleted || !providerBooking.providerCompleted) {
    throw new apiError(
      400,
      "Booking must be completed by both parties before points transfer"
    );
  }

  try {
    await providerBooking.transferPoints();

    const responseData = {
      bookingId: providerBooking._id,
      totalAmount: providerBooking.servicePointsPrice,
      commissionRate: `${providerBooking.commissionRate * 100}%`,
      platformCommission: providerBooking.platformCommission,
      providerEarnings: providerBooking.providerEarnings,
      providerMembership: providerBooking.provider.isPremiumMember
        ? "Premium"
        : "Standard",
      transferredAt: providerBooking.pointsTransferredAt,
    };

    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          responseData,
          `Points transferred successfully. Provider earned ${providerBooking.providerEarnings} points after ${providerBooking.commissionRate * 100}% commission.`
        )
      );
  } catch (error) {
    throw new apiError(500, `Points transfer failed: ${error.message}`);
  }
});

const confirmPurchase = asyncHandler(async (req, res) => {
  // Accept either a Stripe session_id (from frontend redirect) or a paymentIntentId
  const { sessionId, paymentIntentId } = req.body;
  const userId = req.user?._id;

  if (!sessionId && !paymentIntentId) {
    throw new apiError(400, "sessionId or paymentIntentId is required");
  }

  try {
    if (sessionId) {
      // Use existing reconcile helper which retrieves the session and runs webhook logic
      const result = await PaymentService.reconcileCheckoutSession(sessionId);
      return res
        .status(200)
        .json(new apiResponse(200, { result }, "Purchase reconciled"));
    }

    // If paymentIntentId is provided, ask PaymentService to retrieve/verify it.
    // PaymentService may not implement retrieve by payment intent; as a fallback
    // we'll attempt to reconcile by treating the id as session id as well.
    const result =
      await PaymentService.reconcileCheckoutSession(paymentIntentId);
    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          { result },
          "Purchase reconciled via paymentIntentId"
        )
      );
  } catch (err) {
    throw new apiError(
      500,
      `Payment confirmation failed: ${err.message || err}`
    );
  }
});

export {
  confirmPurchase,
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
  transferPointsWithCommission,
};

// Endpoint to check purchase status by Stripe session id
const getPurchaseStatus = asyncHandler(async (req, res) => {
  const { sessionId } = req.query;

  if (!sessionId) {
    throw new apiError(400, "sessionId query parameter is required");
  }

  // Primary lookup: stored stripeSessionId
  let tx = await PointsTransaction.findOne({
    stripeSessionId: sessionId,
  }).lean();

  // Fallbacks: some integrations may store payment intent or save id differently
  if (!tx) {
    // Try matching against payment intent id
    tx = await PointsTransaction.findOne({
      stripePaymentIntentId: sessionId,
    }).lean();
  }

  if (!tx) {
    // Try matching by transaction _id (in case frontend passed the tx id accidentally)
    try {
      const possibleObjectId = sessionId;
      // Only attempt ObjectId lookup if looks like a 24-char hex string
      if (/^[a-fA-F0-9]{24}$/.test(possibleObjectId)) {
        tx = await PointsTransaction.findById(possibleObjectId).lean();
      }
    } catch (err) {
      // ignore
    }
  }

  if (!tx) {
    // Provide helpful debug info in logs to speed up troubleshooting
    try {
      console.warn(
        "getPurchaseStatus: no PointsTransaction found for sessionId",
        sessionId
      );
      const recent = await PointsTransaction.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();
      console.info(
        "Recent PointsTransaction entries (for debugging):",
        recent.map((r) => ({
          id: r._id?.toString(),
          stripeSessionId: r.stripeSessionId,
          status: r.status,
        }))
      );
    } catch (e) {}

    return res
      .status(404)
      .json(new apiResponse(404, {}, "Transaction not found"));
  }

  // Return minimal info: status and totals
  // If transaction is still pending, attempt to reconcile by asking Stripe
  // for the latest session state. This helps in environments where webhooks
  // are not configured or are delayed. Reconciliation will also run the
  // admin notification logic in the same code path as the webhook.
  if (tx.status !== "completed") {
    try {
      // Use the sessionId from query if available, otherwise use stored id
      const sessionToCheck = sessionId || tx.stripeSessionId;
      if (sessionToCheck) {
        await PaymentService.reconcileCheckoutSession(sessionToCheck);
        // Reload the transaction after reconciliation
        tx = await PointsTransaction.findById(tx._id).lean();
      }
    } catch (err) {
      // Don't fail the request if reconciliation fails; log for debugging
      console.warn(
        "Purchase status reconciliation failed:",
        err?.message || err
      );
    }
  }

  const user = await User.findById(tx.user).select("fullname points").lean();

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { transaction: tx, user },
        "Points purchase status fetched"
      )
    );
});

export { getPurchaseStatus };
