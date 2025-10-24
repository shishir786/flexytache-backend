import NotificationService from "../notifications/notification.service.js";
import TransactionService from "../transactions/transaction.service.js";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { PointsConfig } from "./schema/pointsConfig.model.js";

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

  // TODO: STRIPE PAYMENT INTEGRATION
  // When implementing Stripe, replace this section with:

  /* STRIPE IMPLEMENTATION EXAMPLE:

  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

  try {
    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(totalCost * 100), // Stripe expects amount in cents
      currency: config.currency.toLowerCase(), // 'eur'
      metadata: {
        userId: userId.toString(),
        packageId: packageId.toString(),
        basePoints: basePoints.toString(),
        bonusPoints: bonusPoints.toString(),
        userRole: userRole
      },
      description: `${basePoints} points package${bonusPoints > 0 ? ` (+${bonusPoints} bonus)` : ''}`
    });

    // Return payment intent client_secret to frontend for confirmation
    return res.status(200).json(
      new apiResponse(200, {
        clientSecret: paymentIntent.client_secret,
        packageDetails: {
          packageId,
          basePoints,
          bonusPoints,
          totalCost,
          currency: config.currency
        }
      }, "Payment intent created successfully")
    );

  } catch (stripeError) {
    throw new apiError(400, `Payment processing failed: ${stripeError.message}`);
  }

  */

  // TEMPORARY: Simulating successful payment for development
  // Remove this when Stripe is implemented
  const paymentSuccess = true;

  if (!paymentSuccess) {
    throw new apiError(400, "Payment failed. Please try again.");
  }

  let user;
  if (userRole === "provider") {
    user = await Provider.findById(userId);
  } else {
    user = await User.findById(userId);
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  await user.addPoints(totalPointsToAdd);

  // Record transaction in unified transaction system
  try {
    await TransactionService.createPointsPurchaseTransaction({
      userId: user._id,
      userType: userRole === "provider" ? "Provider" : "User",
      amount: totalCost,
      pointsPurchased: basePoints,
      pointsRate: totalCost / basePoints,
      previousBalance: user.points - totalPointsToAdd,
      newBalance: user.points,
      paymentMethod,
      stripePaymentId: null, // No Stripe for simulated
      gatewayFee: 0,
      description: `Purchased ${basePoints} points${bonusPoints > 0 ? ` + ${bonusPoints} bonus` : ""}`,
      status: "completed",
      completedAt: new Date(),
    });
  } catch (err) {
    console.error("Failed to record transaction:", err);
    // Do not fail main request if transaction logging fails
  }

  // Notify admin
  try {
    await NotificationService.notifyAllAdmins({
      type: "points_purchase",
      title: "Points Purchased",
      message: `User ${user.fullname} purchased ${totalPointsToAdd} points for €${totalCost.toFixed(2)}.`,
      relatedData: {
        userId: user._id,
      },
    });
  } catch (notificationError) {
    console.error(
      "Failed to send purchase notification to admin:",
      notificationError
    );
    // Do not fail the main request if notification fails
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        userId: user._id,
        newBalance: user.points,
        packageId: packageId,
        basePoints: basePoints,
        bonusPoints: bonusPoints,
        totalPointsAdded: totalPointsToAdd,
        totalCost: totalCost,
        paymentMethod: paymentMethod,
      },
      `Successfully purchased ${basePoints} points${bonusPoints > 0 ? ` + ${bonusPoints} bonus points` : ""} for €${totalCost.toFixed(2)}`
    )
  );
});

const transferPointsWithCommission = asyncHandler(async (req, res) => {
  const { providerBookingId } = req.body;
  const userId = req.user?._id;

  if (!providerBookingId) {
    throw new apiError(400, "Provider booking ID is required");
  }

  // Import ProviderBooking model
  const { ProviderBooking } = await import(
    "../providerBookings/schema/providerBooking.model.js"
  );

  const providerBooking = await ProviderBooking.findById(providerBookingId)
    .populate("provider", "isPremiumMember fullName")
    .populate("user", "fullName points");

  if (!providerBooking) {
    throw new apiError(404, "Provider booking not found");
  }

  // Check if user is authorized (must be the user or provider in the booking)
  const isUser = providerBooking.user._id.toString() === userId.toString();
  const isProvider =
    providerBooking.provider._id.toString() === userId.toString();

  if (!isUser && !isProvider) {
    throw new apiError(403, "Not authorized to process this booking payment");
  }

  // Check if points have already been transferred
  if (providerBooking.pointsTransferred) {
    throw new apiError(
      400,
      "Points have already been transferred for this booking"
    );
  }

  // Check if booking is completed
  if (!providerBooking.userCompleted || !providerBooking.providerCompleted) {
    throw new apiError(
      400,
      "Booking must be completed by both parties before points transfer"
    );
  }

  try {
    // Use the model method to transfer points with commission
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
  /* STRIPE IMPLEMENTATION:

  const { paymentIntentId } = req.body;
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!paymentIntentId) {
    throw new apiError(400, "Payment intent ID is required");
  }

  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

    // Retrieve the payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    // Verify payment was successful
    if (paymentIntent.status !== 'succeeded') {
      throw new apiError(400, "Payment was not successful");
    }

    // Verify the payment belongs to this user
    if (paymentIntent.metadata.userId !== userId.toString()) {
      throw new apiError(403, "Payment does not belong to this user");
    }

    // Extract package details from metadata
    const packageId = parseInt(paymentIntent.metadata.packageId);
    const basePoints = parseInt(paymentIntent.metadata.basePoints);
    const bonusPoints = parseInt(paymentIntent.metadata.bonusPoints);
    const totalPointsToAdd = basePoints + bonusPoints;

    // Add points to user account
    let user;
    if (userRole === "provider") {
      user = await Provider.findById(userId);
    } else {
      user = await User.findById(userId);
    }

    if (!user) {
      throw new apiError(404, "User not found");
    }

    await user.addPoints(totalPointsToAdd);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          userId: user._id,
          newBalance: user.points,
          packageId: packageId,
          basePoints: basePoints,
          bonusPoints: bonusPoints,
          totalPointsAdded: totalPointsToAdd,
          paymentIntentId: paymentIntentId,
        },
        `Successfully confirmed purchase: ${basePoints} points${bonusPoints > 0 ? ` + ${bonusPoints} bonus points` : ""}`
      )
    );

  } catch (stripeError) {
    throw new apiError(400, `Payment confirmation failed: ${stripeError.message}`);
  }

  */

  // TEMPORARY: This endpoint is not active until Stripe is implemented
  throw new apiError(
    501,
    "Payment confirmation endpoint not yet implemented. Use /purchase for development."
  );
});

export {
  confirmPurchase,
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
  transferPointsWithCommission,
};
