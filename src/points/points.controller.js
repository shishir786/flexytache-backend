import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { PointsConfig } from "./schema/pointsConfig.model.js";

// Get user's points balance
const getPointsBalance = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  let user;
  if (userRole === "provider") {
    user = await Provider.findById(userId).select("points");
  } else {
    user = await User.findById(userId).select("points");
  }

  if (!user) {
    throw new apiError(404, "User not found");
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { points: user.points },
        "Points balance retrieved successfully"
      )
    );
});

// Get points pricing information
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
    costPerPoint: config.costPerPoint,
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

// Purchase points through payment
const purchasePoints = asyncHandler(async (req, res) => {
  const { amount, paymentMethod = "card", packageId } = req.body;
  const userId = req.user?._id;
  const userRole = req.user?.role;

  if (!userId) {
    throw new apiError(401, "User not authenticated");
  }

  if (!amount) {
    throw new apiError(400, "Points amount is required");
  }

  if (amount <= 0) {
    throw new apiError(400, "Amount must be positive");
  }

  // Get active pricing configuration from database
  const config = await PointsConfig.findOne({ isActive: true });
  if (!config) {
    throw new apiError(
      404,
      "Points pricing configuration not found. Please contact administrator."
    );
  }

  let totalCost;
  let bonusPoints = 0;
  let finalPointsAmount = amount;

  if (packageId) {
    // User selected a predefined package
    const selectedPackage = config.packages.find(
      (pkg) => pkg.id === parseInt(packageId)
    );
    if (!selectedPackage) {
      throw new apiError(400, "Invalid package selected");
    }
    if (amount !== selectedPackage.points) {
      throw new apiError(400, "Amount doesn't match selected package");
    }
    totalCost = selectedPackage.cost;
    bonusPoints = selectedPackage.bonusPoints;
    finalPointsAmount = amount + bonusPoints;
  } else {
    // Custom amount - calculate cost at standard rate
    totalCost = amount * config.costPerPoint;
  }

  // TODO: Integrate with actual payment gateway (Stripe, PayPal, etc.)
  // For now, we'll simulate a successful payment

  // Here you would normally:
  // 1. Process payment with payment gateway
  // 2. Verify payment success
  // 3. Then add points to user's account
  // Simulating successful payment for now
  const paymentSuccess = true; // This would come from payment gateway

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

  await user.addPoints(finalPointsAmount);

  return res.status(200).json(
    new apiResponse(
      200,
      {
        userId: user._id,
        newBalance: user.points,
        purchasedAmount: amount,
        bonusPoints: bonusPoints,
        totalPointsAdded: finalPointsAmount,
        totalCost: totalCost,
        paymentMethod: paymentMethod,
      },
      `Successfully purchased ${amount} points${bonusPoints > 0 ? ` + ${bonusPoints} bonus points` : ""} for $${totalCost.toFixed(2)}`
    )
  );
});

// Transfer points with commission (for booking completion)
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

export {
  getPointsBalance,
  getPointsPricing,
  purchasePoints,
  transferPointsWithCommission,
};
