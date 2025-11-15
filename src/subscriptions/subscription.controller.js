import NotificationService from "../notifications/notification.service.js";
import TransactionService from "../transactions/transaction.service.js";
import { Provider } from "../users/schema/provider.model.js";
import { User } from "../users/schema/user.model.js";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { Subscription } from "./schema/subscription.model.js";
import { SubscriptionConfig } from "./schema/subscriptionConfig.model.js";

// Get subscription pricing for both user types
const getSubscriptionPricing = asyncHandler(async (req, res) => {
  const userPricing = await SubscriptionConfig.getPricingForUserType("user");
  const providerPricing =
    await SubscriptionConfig.getPricingForUserType("provider");

  if (!userPricing || !providerPricing) {
    throw new apiError(500, "Subscription pricing not configured");
  }

  return res.status(200).json(
    new apiResponse(
      200,
      {
        user: userPricing,
        provider: providerPricing,
      },
      "Subscription pricing retrieved successfully"
    )
  );
});

// Subscribe a user to premium membership
const subscribeToPremium = asyncHandler(async (req, res) => {
  // No request body required — always use Stripe Checkout for subscription purchases.
  // Frontend should simply call this endpoint (POST) with the authenticated user
  // and the server will create a Stripe Checkout session and return the URL.
  const paymentMethod = "stripe";
  let paymentReference = null;
  const userId = req.user._id;
  const userType = req.user.role; // "user" or "provider"

  // Check if user already has an active subscription
  const existingSubscription = await Subscription.findActiveSubscription(
    userId,
    userType
  );
  if (existingSubscription) {
    throw new apiError(400, "User already has an active premium subscription");
  }

  // Get pricing configuration
  const config = await SubscriptionConfig.getPricingForUserType(userType);
  if (!config) {
    throw new apiError(404, `Subscription pricing not found for ${userType}`);
  }

  // ===============================================================================
  // 🔥 STRIPE PAYMENT INTEGRATION GOES HERE 🔥
  // ===============================================================================
  //
  // TODO: Add Stripe payment processing here
  //
  // 1. Create Stripe Payment Intent:
  //    const paymentIntent = await stripe.paymentIntents.create({
  //      amount: Math.round(config.monthlyPrice * 100), // Stripe uses cents
  //      currency: config.currency.toLowerCase(),
  //      metadata: {
  //        userId: userId,
  //        userType: userType,
  //        subscriptionType: 'premium_monthly'
  //      }
  //    });
  //
  // 2. Handle payment confirmation:
  //    if (paymentIntent.status !== 'succeeded') {
  //      throw new apiError(402, "Payment failed or requires additional action");
  //    }
  //
  // 3. Set payment reference from Stripe:
  //    paymentReference = paymentIntent.id;
  //
  // 4. Optional: Create Stripe Customer if doesn't exist
  // 5. Optional: Set up recurring subscription with Stripe Subscriptions API
  //
  // ===============================================================================

  // Create subscription record in DB but mark as pending until Stripe confirms
  const userModel = userType === "user" ? "User" : "Provider";
  const startDate = new Date();
  const endDate = new Date(
    startDate.getTime() + config.durationDays * 24 * 60 * 60 * 1000
  );

  const subscription = await Subscription.create({
    user: userId,
    userModel: userModel,
    userType: userType,
    startDate: startDate,
    endDate: endDate,
    status: "pending", // will be set to active after webhook confirmation
    amount: config.monthlyPrice,
    currency: config.currency,
    paymentMethod: paymentMethod,
    paymentReference: null,
    configSnapshot: {
      monthlyPrice: config.monthlyPrice,
      durationDays: config.durationDays,
      features: config.features,
    },
  });

  // Create a Stripe Checkout Session for a recurring subscription via payment-handle
  const PaymentService = await import(
    "../payment-handle/payment-handle.service.js"
  );
  const session =
    await PaymentService.default.createCheckoutSessionForStripeSubscription(
      userId,
      {
        priceValue: config.monthlyPrice,
        currency: config.currency,
        productName: `Premium Subscription (${userType})`,
        // Let the payment helper build the success URL so it includes the
        // Stripe {CHECKOUT_SESSION_ID} placeholder and returnTo param.
        // The helper will use ORIGIN / FRONTEND_URL or fallback to localhost.
        returnTo: "/subscription",
        metadata: {
          subscriptionId: subscription._id.toString(),
          userType: userType,
        },
      }
    );

  // Defensive logging: ensure we have a useful return even if the helper
  // returns a slightly different shape (some helpers return { checkoutUrl } or
  // { checkoutUrl: session.url, sessionId: session.id, raw: { id, metadata } }).
  try {
    console.info("subscribeToPremium: stripe session result:", {
      session,
    });
  } catch (e) {}

  // Prefer explicit fields, fall back to raw values if needed
  const returnedSessionId =
    session?.sessionId || session?.raw?.id || session?.id || null;
  const returnedSessionUrl =
    session?.checkoutUrl ||
    session?.checkout_url ||
    session?.raw?.url ||
    (returnedSessionId
      ? `https://checkout.stripe.com/pay/${returnedSessionId}`
      : null);

  // Save Stripe session id (use as paymentReference) and return session URL
  subscription.paymentReference = returnedSessionId;
  await subscription.save();

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { sessionUrl: returnedSessionUrl, sessionId: returnedSessionId },
        "Redirect to Stripe Checkout to complete subscription"
      )
    );
});

// Get current user's subscription details
const getMySubscription = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userType = req.user.role;

  const subscription = await Subscription.findActiveSubscription(
    userId,
    userType
  );

  if (!subscription) {
    return res
      .status(200)
      .json(new apiResponse(200, null, "No active subscription found"));
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        subscription,
        "Subscription details retrieved successfully"
      )
    );
});

// Get subscription history for current user
const getMySubscriptionHistory = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userType = req.user.role;
  const { page = 1, limit = 10 } = req.query;

  const userModel = userType === "user" ? "User" : "Provider";

  const options = {
    page: parseInt(page),
    limit: parseInt(limit),
    sort: { createdAt: -1 },
    populate: {
      path: "user",
      select: "fullname email",
    },
  };

  const subscriptions = await Subscription.paginate(
    { user: userId, userModel: userModel },
    options
  );

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        subscriptions,
        "Subscription history retrieved successfully"
      )
    );
});

// Cancel current subscription
const cancelSubscription = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const userId = req.user._id;
  const userType = req.user.role;

  const subscription = await Subscription.findActiveSubscription(
    userId,
    userType
  );
  if (!subscription) {
    throw new apiError(404, "No active subscription found");
  }

  // Cancel the subscription
  await subscription.cancel(reason);

  // Update user's premium membership status
  const UserModel = userType === "user" ? User : Provider;
  const user = await UserModel.findById(userId);
  await user.deactivatePremiumMembership();

  return res
    .status(200)
    .json(
      new apiResponse(200, subscription, "Subscription cancelled successfully")
    );
});

// Check premium membership status
const checkPremiumStatus = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userType = req.user.role;

  const UserModel = userType === "user" ? User : Provider;
  const user = await UserModel.findById(userId);

  const isActive = user.checkPremiumMembershipStatus();
  const daysRemaining = user.getPremiumMembershipDaysRemaining();

  const response = {
    isPremiumMember: user.isPremiumMember,
    isActive: isActive,
    expiryDate: user.premiumMembershipExpiry,
    daysRemaining: daysRemaining,
  };

  if (user.currentSubscription) {
    const subscription = await Subscription.findById(user.currentSubscription);
    response.subscription = subscription;
  }

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        response,
        "Premium membership status retrieved successfully"
      )
    );
});

// Renew subscription (for auto-renewal or manual renewal)
const renewSubscription = asyncHandler(async (req, res) => {
  const { paymentReference } = req.body;
  const userId = req.user._id;
  const userType = req.user.role;

  // Get current subscription
  const currentSubscription = await Subscription.findActiveSubscription(
    userId,
    userType
  );
  if (!currentSubscription) {
    throw new apiError(404, "No active subscription found to renew");
  }

  // Get current pricing (in case it has changed)
  const config = await SubscriptionConfig.getPricingForUserType(userType);
  if (!config) {
    throw new apiError(404, `Subscription pricing not found for ${userType}`);
  }

  // ===============================================================================
  // 🔥 STRIPE RENEWAL PAYMENT INTEGRATION GOES HERE 🔥
  // ===============================================================================
  //
  // TODO: Add Stripe payment processing for renewal
  //
  // 1. Create Stripe Payment Intent for renewal:
  //    const renewalPaymentIntent = await stripe.paymentIntents.create({
  //      amount: Math.round(config.monthlyPrice * 100), // Stripe uses cents
  //      currency: config.currency.toLowerCase(),
  //      metadata: {
  //        userId: userId,
  //        userType: userType,
  //        subscriptionId: currentSubscription._id,
  //        subscriptionType: 'premium_monthly_renewal'
  //      }
  //    });
  //
  // 2. Handle payment confirmation:
  //    if (renewalPaymentIntent.status !== 'succeeded') {
  //      throw new apiError(402, "Renewal payment failed");
  //    }
  //
  // 3. Set payment reference from Stripe:
  //    paymentReference = renewalPaymentIntent.id;
  // ===============================================================================

  // Calculate new end date
  const newEndDate = new Date(
    currentSubscription.endDate.getTime() +
      config.durationDays * 24 * 60 * 60 * 1000
  );

  // Renew subscription
  const newSubscription = await currentSubscription.renew(
    newEndDate,
    config.monthlyPrice
  );
  if (paymentReference) {
    newSubscription.paymentReference = paymentReference;
    await newSubscription.save();
  }

  // Update user's premium membership
  const UserModel = userType === "user" ? User : Provider;
  const user = await UserModel.findById(userId);
  await user.activatePremiumMembership(newEndDate, newSubscription._id);

  return res
    .status(200)
    .json(
      new apiResponse(200, newSubscription, "Subscription renewed successfully")
    );
});

// Get subscription statistics (for admin or user dashboard)
const getSubscriptionStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userType = req.user.role;

  // Get user's subscription history stats
  const userModel = userType === "user" ? "User" : "Provider";

  const stats = await Subscription.aggregate([
    { $match: { user: userId, userModel: userModel } },
    {
      $group: {
        _id: null,
        totalSubscriptions: { $sum: 1 },
        totalSpent: { $sum: "$amount" },
        activeSubscriptions: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "active"] },
                  { $gt: ["$endDate", new Date()] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const result =
    stats.length > 0
      ? stats[0]
      : {
          totalSubscriptions: 0,
          totalSpent: 0,
          activeSubscriptions: 0,
        };

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        result,
        "Subscription statistics retrieved successfully"
      )
    );
});

// ===============================================================================
// 🔥 STRIPE WEBHOOK HANDLER GOES HERE 🔥
// ===============================================================================
//
// TODO: Add Stripe webhook handler for payment confirmations
//
// const handleStripeWebhook = asyncHandler(async (req, res) => {
//   const sig = req.headers['stripe-signature'];
//   const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
//
//   let event;
//   try {
//     event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
//   } catch (err) {
//     throw new apiError(400, `Webhook signature verification failed: ${err.message}`);
//   }
//
//   switch (event.type) {
//     case 'payment_intent.succeeded':
//       const paymentIntent = event.data.object;
//
//       // Find subscription by payment reference
//       const subscription = await Subscription.findOne({
//         paymentReference: paymentIntent.id,
//         status: 'pending'
//       });
//
//       if (subscription) {
//         // Activate subscription
//         subscription.status = 'active';
//         await subscription.save();
//
//         // Activate user's premium membership
//         const UserModel = subscription.userType === "user" ? User : Provider;
//         const user = await UserModel.findById(subscription.user);
//         if (user) {
//           await user.activatePremiumMembership(subscription.endDate, subscription._id);
//
//           // 🎉 FIRST SUBSCRIPTION BONUS: Add +10 points for users
//           if (subscription.userType === "user") {
//             const subscriptionCount = await Subscription.countDocuments({
//               user: subscription.user,
//               userModel: "User",
//               status: { $in: ["active", "expired"] }
//             });
//
//             if (subscriptionCount === 1) {
//               await user.addPoints(10);
//               console.log(`🎉 Stripe: First subscription bonus awarded to ${user.email}`);
//             }
//           }
//         }
//       }
//       break;
//
//     case 'payment_intent.payment_failed':
//       const failedPayment = event.data.object;
//
//       // Find and cancel subscription
//       const failedSubscription = await Subscription.findOne({
//         paymentReference: failedPayment.id
//       });
//
//       if (failedSubscription) {
//         failedSubscription.status = 'cancelled';
//         failedSubscription.cancellationReason = 'Payment failed';
//         await failedSubscription.save();
//       }
//       break;
//
//     default:
//       console.log(`Unhandled event type ${event.type}`);
//   }
//
//   res.json({ received: true });
// });
//
// ===============================================================================

export {
  cancelSubscription,
  checkPremiumStatus,
  getMySubscription,
  getMySubscriptionHistory,
  getSubscriptionPricing,
  getSubscriptionStats,
  renewSubscription,
  subscribeToPremium,
};
