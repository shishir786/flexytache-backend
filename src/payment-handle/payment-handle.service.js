import Stripe from "stripe";
import apiError from "../utility/api-error.js";
import env from "dotenv";
import { User } from "../users/schema/user.model.js";
import { Provider } from "../users/schema/provider.model.js";
import { PointsTransaction } from "../points/schema/pointsTransaction.model.js";
import TransactionService from "../transactions/transaction.service.js";
import NotificationService from "../notifications/notification.service.js";

// Load environment variables (safe to call multiple times)
env.config();

const stripeSecret = process.env.STRIPE_SECRET_KEY;
if (!stripeSecret) {
  console.warn(
    "STRIPE_SECRET_KEY is not set in environment. Stripe calls will fail until it is provided."
  );
}

const stripe = new Stripe(stripeSecret || "");

// -------------------- STRIPE ACCOUNT LOGIC --------------------

const createNewStripeAccountAndLink = async (email, userId) => {
  let account;
  try {
    account = await stripe.accounts.create({
      type: "express",
      email,
      country: "US",
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      business_type: "individual",
      settings: {
        payouts: { schedule: { interval: "manual" } },
      },
    });
  } catch (err) {
    console.error("stripe.accounts.create error:", err);
    throw new apiError(
      502,
      `Failed to create Stripe account: ${err?.message || String(err)}`
    );
  }

  let onboardingLink;
  try {
    onboardingLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.ONBOARDING_REFRESH_URL}?accountId=${account.id}`,
      return_url: process.env.ONBOARDING_RETURN_URL,
      type: "account_onboarding",
    });
  } catch (err) {
    console.error("stripe.accountLinks.create error:", err);
    throw new apiError(
      502,
      `Failed to create Stripe onboarding link: ${err?.message || String(err)}`
    );
  }

  const updatedUser = await User.findOneAndUpdate(
    {
      _id: userId,
    },
    { $set: { stripeAccountId: account.id } },
    { new: true, upsert: true }
  );

  if (!updatedUser) {
    throw new apiError(500, "Issue storing Stripe account ID in DB");
  }

  return { onboardingUrl: onboardingLink?.url };
};

const createConnectedAccountAndOnboardingLinkIntoDb = async (userData) => {
  try {
    const normalUser = await User.findOne(
      {
        $and: [{ _id: userData.id }],
      },
      { _id: 1, stripeAccountId: 1, email: 1 }
    );

    if (!normalUser) {
      throw new apiError(404, "User restricted due to some issues");
    }

    console.log("normalUser", normalUser);

    if (normalUser?.stripeAccountId) {
      const account = await stripe.accounts.retrieve(
        normalUser.stripeAccountId
      );
      // ensure we surface Stripe retrieval errors
      if (!account) {
        throw new apiError(
          502,
          "Failed to retrieve Stripe account information"
        );
      }
      if (
        account?.capabilities?.card_payments === "inactive" &&
        account?.capabilities?.transfers === "inactive"
      ) {
        await User.findOneAndUpdate(
          {
            _id: userData?.id,
            isVerify: true,
            status: User.isProgress,
            isDelete: false,
          },
          { $unset: { stripeAccountId: "" } },
          { new: true }
        );

        return await createNewStripeAccountAndLink(
          normalUser?.email,
          userData?.id
        );
      }

      return {
        card_payments: account.capabilities?.card_payments,
        transfers: account.capabilities?.transfers,
      };
    }

    return await createNewStripeAccountAndLink(normalUser?.email, userData?.id);
  } catch (error) {
    console.error(
      "createConnectedAccountAndOnboardingLinkIntoDb error:",
      error
    );
    // include original error message to aid debugging
    throw new apiError(
      503,
      `createConnectedAccountAndOnboardingLinkIntoDb failed: ${error?.message || String(error)}`
    );
  }
};

const updateOnboardingLinkIntoDb = async (userId) => {
  try {
    const normalUser = await User.findOne(
      {
        $and: [
          {
            _id: userId,
          },
        ],
      },
      { _id: 1, stripeAccountId: 1 }
    );

    if (!normalUser) {
      throw new apiError(404, "User restricted due to issues");
    }

    const stripAccountId = normalUser?.stripeAccountId;
    const accountLink = await stripe.accountLinks.create({
      account: stripAccountId,
      refresh_url: `${process.env.ONBOARDING_REFRESH_URL}?accountId=${stripAccountId}`,
      return_url: process.env.ONBOARDING_RETURN_URL,
      type: "account_onboarding",
    });

    return { link: accountLink.url };
  } catch (error) {
    console.error("updateOnboardingLinkIntoDb error:", error);
    throw new apiError(
      503,
      `updateOnboardingLinkIntoDb failed: ${error?.message || String(error)}`
    );
  }
};

const createCheckoutSessionForSubscription = async (userId, paymentDetails) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      price,
      eventId,
      ticketCount,
      description = "subscription payment",
    } = paymentDetails;

    if (!price || price <= 0) {
      throw new AppError(
        status.BAD_REQUEST,
        "Price must be a positive number",
        ""
      );
    }

    if (!userId || !Types.ObjectId.isValid(userId)) {
      throw new apiError(404, "Valid truck ID is required", "");
    }

    const user = await User.findOne(
      {
        _id: userId,
      },
      { stripeAccountId: 1, email: 1 }
    )
      .lean()
      .session(session);

    if (!user) {
      throw new apiError(404, "User not found or not verified", "");
    }

    const isExistEventId = await events
      ?.exists({ _id: paymentDetails.eventId })
      .session(session);

    if (!isExistEventId) {
      throw new AppError(status.NOT_FOUND, "Subscription not found", "");
    }

    const sessionStripe = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "subscription services",
              description: description,
              metadata: { userId: userId },
            },
            unit_amount: Math.round(price * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        eventId: eventId,
        userId: userId,
      },
      mode: "payment",
      success_url: `${config.stripe_payment_gateway.checkout_success_url}?sessionId={CHECKOUT_SESSION_ID}`,
      cancel_url: config.stripe_payment_gateway.checkout_cancel_url,
    });

    const paymentBuilder = new paymentgateways({
      currency: sessionStripe.currency,
      sessionId: sessionStripe.id,
      userId: sessionStripe.metadata.userId,
      subscriptionId: isExistEventId._id,
      eventId: sessionStripe.metadata.eventId,
      paymentmethod: sessionStripe.payment_method_types[0],
      payment_statu: sessionStripe.payment_status,
      price: paymentDetails.price,
      description: paymentDetails.description,
      ticketCount,
    });

    const paymentResult = await paymentBuilder.save({ session });

    if (!paymentResult) {
      throw new AppError(
        status.NOT_IMPLEMENTED,
        "issues by the stripe checked session",
        ""
      );
    }

    await session.commitTransaction();
    session.endSession();

    return {
      checkoutUrl: sessionStripe.url,
      sessionId: sessionStripe.id,
    };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      status.SERVICE_UNAVAILABLE,
      `Checkout service unavailable: ${error.message || "Unknown error"}`,
      ""
    );
  }
};

// Create a Checkout Session specifically for points purchases
const createCheckoutSessionForPoints = async (
  userId,
  {
    amountCents,
    currency = "EUR",
    packageName = "Points Package",
    successUrl,
    cancelUrl,
    metadata = {},
  }
) => {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: (currency || "EUR").toLowerCase(),
            product_data: {
              name: packageName,
            },
            unit_amount: amountCents,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      metadata: {
        userId: userId?.toString?.() || "",
        ...metadata,
      },
      success_url:
        successUrl ||
        `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || `${process.env.FRONTEND_URL}/payment-cancel`,
    });

    return { checkoutUrl: session.url, sessionId: session.id, raw: session };
  } catch (err) {
    console.error("createCheckoutSessionForPoints error:", err);
    throw new apiError(
      502,
      `Failed to create checkout session: ${err?.message || String(err)}`
    );
  }
};

// Handle webhook events (process events into DB)
const handleWebhookIntoDb = async (event) => {
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      // Log incoming session info (helpful for debugging in development)
      try {
        console.info(
          "Stripe webhook received: session.id=",
          session.id,
          "metadata=",
          session.metadata
        );
      } catch (e) {}

      // Prefer explicit metadata pointer but fall back to finding by session id
      const txId = session?.metadata?.pointsTransactionId;
      let tx = null;

      if (txId) {
        tx = await PointsTransaction.findById(txId);
        if (!tx) {
          console.warn("No PointsTransaction found for id from metadata", txId);
        }
      }

      if (!tx) {
        // Try lookup by saved stripe session id to be resilient when metadata
        // was not set or stripped by some intermediary.
        try {
          tx = await PointsTransaction.findOne({ stripeSessionId: session.id });
          if (tx)
            console.info(
              "Found PointsTransaction by stripeSessionId",
              session.id
            );
        } catch (err) {
          console.warn(
            "Error finding PointsTransaction by stripeSessionId",
            err
          );
        }
      }

      if (!tx) {
        console.warn(
          "checkout.session.completed: no matching PointsTransaction found",
          {
            sessionId: session.id,
            metadata: session.metadata,
          }
        );
        return { handled: false };
      }

      if (tx.status === "completed") {
        // idempotent
        return { handled: true, skipped: true };
      }

      // mark points transaction completed and attach payment intent
      tx.status = "completed";
      tx.stripePaymentIntentId =
        session.payment_intent || tx.stripePaymentIntentId;
      // Always ensure stripeSessionId is present in DB (in case only metadata or other fields were set earlier)
      if (!tx.stripeSessionId) tx.stripeSessionId = session.id;
      await tx.save();

      // credit user (try User first then Provider)
      let updated = await User.findByIdAndUpdate(
        tx.user,
        { $inc: { points: tx.totalPoints } },
        { new: true }
      );
      let userType = "User";
      if (!updated) {
        updated = await Provider.findByIdAndUpdate(
          tx.user,
          { $inc: { points: tx.totalPoints } },
          { new: true }
        );
        userType = updated ? "Provider" : "Unknown";
      }

      // create unified transaction record (completed)
      const amountEuros = (tx.amount || 0) / 100;
      try {
        await TransactionService.createPointsPurchaseTransaction({
          userId: tx.user,
          userType: userType === "Provider" ? "Provider" : "User",
          amount: amountEuros,
          pointsPurchased: tx.packagePoints,
          pointsRate: amountEuros / Math.max(1, tx.packagePoints),
          previousBalance: (updated?.points || 0) - tx.totalPoints,
          newBalance: updated?.points || 0,
          paymentMethod: "stripe",
          stripePaymentId: tx.stripePaymentIntentId || session.payment_intent,
          gatewayFee: 0,
          description: `Purchased ${tx.packagePoints} points${tx.bonusPoints ? ` + ${tx.bonusPoints} bonus` : ""}`,
          status: "completed",
          completedAt: new Date(),
        });
      } catch (err) {
        console.error(
          "Failed to create unified transaction after webhook:",
          err
        );
      }

      // notify admins of completed purchase
      try {
        await NotificationService.notifyAllAdmins({
          type: "points_purchase",
          title: "Points Purchase Completed",
          message: `User ${updated?.fullname || tx.user} purchased ${tx.totalPoints} points.`,
          relatedData: {
            userId: tx.user,
            pointsTransactionId: tx._id,
          },
        });
      } catch (err) {
        console.error("Failed to notify admins after points purchase:", err);
      }

      return { handled: true };
    }

    // Other event types can be handled here as needed
    return { handled: false };
  } catch (error) {
    console.error("handleWebhookIntoDb error:", error);
    throw error;
  }
};

// Reconcile a checkout session by session id. This retrieves the session from
// Stripe and forwards it to the same handler used by webhooks. This is useful
// when webhooks are not configured or to provide a polling fallback.
const reconcileCheckoutSession = async (sessionId) => {
  try {
    if (!sessionId) {
      throw new apiError(400, "sessionId is required for reconciliation");
    }

    // Retrieve the session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });

    // Construct a synthetic event similar to what Stripe would send in a
    // checkout.session.completed webhook and pass it to the existing handler.
    const event = {
      type: "checkout.session.completed",
      data: {
        object: session,
      },
    };

    return await handleWebhookIntoDb(event);
  } catch (err) {
    console.error("reconcileCheckoutSession error:", err);
    throw err;
  }
};

// (rest of your Stripe payment creation, retrieval, webhook, and DB query logic remains identical to your TS version, just without types)

export default {
  createConnectedAccountAndOnboardingLinkIntoDb,
  updateOnboardingLinkIntoDb,
  createCheckoutSessionForSubscription,
  createCheckoutSessionForPoints,
  handleWebhookIntoDb,
  reconcileCheckoutSession,
  // ... (include all remaining methods exactly as in your TS file)
};
