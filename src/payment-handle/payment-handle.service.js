import Stripe from "stripe";
import apiError from "../utility/api-error.js";
import env from "dotenv";
import { User } from "../users/schema/user.model.js";
import { Provider } from "../users/schema/provider.model.js";
import { PointsTransaction } from "../points/schema/pointsTransaction.model.js";
import { PointsConfig } from "../points/schema/pointsConfig.model.js";
import TransactionService from "../transactions/transaction.service.js";
import NotificationService from "../notifications/notification.service.js";
import app from "../app.js";
import paymentgateways from "./schema/payment.model.js";
import mongoose from "mongoose";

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
      pointId,
      description = "Subscription payment",
      metadata = {},
      successUrl,
      cancelUrl,
      currency = "USD",
      productName = "Subscription Service",
    } = paymentDetails;

    if (!price || price <= 0) {
      throw new apiError(400, "Price must be a positive number", "");
    }

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      throw new apiError(400, "Valid user ID is required", "");
    }

    const user = await User.findOne(
      { _id: userId },
      { stripeAccountId: 1, email: 1 }
    )
      .lean()
      .session(session);

    if (!user) {
      throw new apiError(404, "User not found or not verified", "");
    }

    // Ensure metadata values are strings (Stripe requires string values)
    const safeMetadata = {};
    Object.entries(metadata || {}).forEach(([k, v]) => {
      try {
        safeMetadata[k] = typeof v === "string" ? v : String(v);
      } catch (e) {
        safeMetadata[k] = "";
      }
    });
    // Always include userId as string
    safeMetadata.userId = userId?.toString?.() || String(userId);

    // ✅ Create Stripe checkout session
    const sessionStripe = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: (currency || "USD").toLowerCase(),
            product_data: {
              name: productName,
              description,
              // attach metadata at product level as well (optional)
              metadata: safeMetadata,
            },
            unit_amount: Math.round(price * 100),
          },
          quantity: 1,
        },
      ],
      // Ensure metadata values are strings to avoid Stripe validation errors
      metadata: safeMetadata,
      mode: "payment",
      success_url:
        successUrl ||
        `${process.env.CHECKOUT_SUCCESS_URL}?sessionId={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || process.env.CHECKOUT_CANCEL_URL,
    });

    if (!sessionStripe?.id || !sessionStripe?.url) {
      throw new apiError(500, "Failed to create Stripe session", "");
    }

    // ✅ Save payment record
    const paymentRecord = new paymentgateways({
      currency: sessionStripe.currency,
      sessionId: sessionStripe.id,
      userId,
      payment_method: sessionStripe.payment_method_types[0],
      payment_status: sessionStripe.payment_status,
      price,
      description,
      pointId,
    });

    await paymentRecord.save({ session });

    await session.commitTransaction();
    session.endSession();

    return {
      checkoutUrl: sessionStripe.url,
      sessionId: sessionStripe.id,
      // Keep a minimal `raw` object for backward compatibility with frontend
      // consumers that expect a `raw` field. Only include the id and metadata
      // to avoid exposing the full Stripe session object.
      raw: { id: sessionStripe.id, metadata: sessionStripe.metadata },
    };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    if (error instanceof apiError) {
      throw error;
    }

    throw new apiError(
      503,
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

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      // Minimal raw for backward compatibility
      raw: { id: session.id, metadata: session.metadata },
    };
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
      const stripeSession = event.data.object;

      // Only log a minimal, safe subset of the Stripe session to avoid
      // storing or printing unused/empty fields that don't match our domain.
      console.log("handleWebhookIntoDb: checkout.session.completed", {
        id: stripeSession.id,
        metadata: stripeSession.metadata,
        payment_status: stripeSession.payment_status,
        payment_intent: stripeSession.payment_intent,
        currency: stripeSession.currency,
        amount_total: stripeSession.amount_total,
      });

      // Log incoming session info (helpful for debugging in development)
      try {
        console.info(
          "Stripe webhook received: session.id=",
          stripeSession.id,
          "metadata=",
          stripeSession.metadata
        );
      } catch (e) {}

      // Prefer explicit metadata pointer but fall back to finding by session id
      const txId = stripeSession?.metadata?.pointsTransactionId;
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
          tx = await PointsTransaction.findOne({
            stripeSessionId: stripeSession.id,
          });
          if (tx)
            console.info(
              "Found PointsTransaction by stripeSessionId",
              stripeSession.id
            );

          // Update or create a payment record with the details reported by Stripe.
          // Do NOT pass the Stripe session object as the Mongoose transaction
          // session (that caused errors before). No mongoose session is used here.
          const recordedPayment = await paymentgateways.findOneAndUpdate(
            {
              userId: stripeSession.metadata?.userId || null,
              sessionId: stripeSession.id,
            },
            {
              $set: {
                payable_name: stripeSession.customer_details?.name || "",
                payable_email: stripeSession.customer_details?.email || "",
                payment_intent: stripeSession.payment_intent,
                payment_status: stripeSession.payment_status,
                country: stripeSession.customer_details?.address?.country || "",
              },
            },
            { new: true, upsert: true }
          );

          if (!recordedPayment) {
            console.warn(
              "Failed to update or create payment record for session",
              stripeSession.id
            );
          }
        } catch (err) {
          console.warn(
            "Error finding PointsTransaction by stripeSessionId",
            err
          );
        }
      }

      if (!tx) {
        console.warn(
          "checkout.session.completed: no matching PointsTransaction found, attempting to create one from Stripe session metadata",
          {
            sessionId: stripeSession.id,
            metadata: stripeSession.metadata,
          }
        );

        // Attempt to construct a PointsTransaction from Stripe session metadata
        try {
          const meta = stripeSession.metadata || {};
          const userIdFromMeta = meta.userId || meta.user_id || null;
          const packageIdFromMeta = meta.packageId || meta.package_id || null;
          const amount =
            stripeSession.amount_total || stripeSession.amount_subtotal || 0;

          // Try to resolve package points and bonus from PointsConfig
          let packagePoints = null;
          let bonusPoints = 0;
          let config = null;
          try {
            config = await PointsConfig.findOne({ isActive: true }).lean();
            if (config && packageIdFromMeta) {
              const pkg = (config.packages || []).find(
                (p) => String(p.id) === String(packageIdFromMeta)
              );
              if (pkg) {
                packagePoints = pkg.points;
                bonusPoints = pkg.bonusPoints || 0;
              }
            }
          } catch (e) {
            // ignore config read failures and fall back
            console.warn(
              "Could not load PointsConfig to infer package points:",
              e?.message || e
            );
          }

          if (packagePoints === null) {
            // Fallback: infer points by dividing amount (in euros) by point rate
            const pointRate = (config && config.pointToEuroRate) || 1;
            packagePoints = Math.max(1, Math.round(amount / 100 / pointRate));
            bonusPoints = 0;
          }

          const created = await PointsTransaction.create({
            user: userIdFromMeta || null,
            packageId: packageIdFromMeta ? Number(packageIdFromMeta) : 0,
            packagePoints,
            bonusPoints,
            totalPoints: (packagePoints || 0) + (bonusPoints || 0),
            amount: amount || 0,
            currency:
              stripeSession.currency || (config && config.currency) || "EUR",
            stripeSessionId: stripeSession.id,
            stripePaymentIntentId: stripeSession.payment_intent || null,
            status:
              stripeSession.payment_status === "paid" ? "completed" : "pending",
            meta: { source: "webhook-created" },
          });

          tx = created;
          console.info(
            "Created PointsTransaction from Stripe session:",
            tx._id?.toString()
          );
        } catch (e) {
          console.error(
            "Failed to create PointsTransaction from Stripe session metadata:",
            e
          );
          return { handled: false };
        }
      }

      if (tx.status === "completed") {
        // idempotent
        return { handled: true, skipped: true };
      }

      // Update or create a payment record (ensure payment_status reflects Stripe)
      try {
        await paymentgateways.findOneAndUpdate(
          {
            userId: tx.user || stripeSession.metadata?.userId || null,
            sessionId: stripeSession.id,
          },
          {
            $set: {
              payable_name: stripeSession.customer_details?.name || "",
              payable_email: stripeSession.customer_details?.email || "",
              payment_intent: stripeSession.payment_intent,
              payment_status: stripeSession.payment_status,
              country: stripeSession.customer_details?.address?.country || "",
            },
          },
          { new: true, upsert: true }
        );
      } catch (err) {
        console.warn(
          "Failed to ensure payment record is updated for session",
          stripeSession.id,
          err
        );
      }

      // Atomically mark points transaction completed and attach payment intent
      let finalTx = tx;
      try {
        const updated = await PointsTransaction.findByIdAndUpdate(
          tx._id,
          {
            $set: {
              status: "completed",
              stripePaymentIntentId:
                stripeSession.payment_intent || tx.stripePaymentIntentId,
              stripeSessionId: stripeSession.id,
            },
          },
          { new: true }
        ).lean();

        if (!updated) {
          console.warn(
            "Failed to atomically update PointsTransaction",
            tx._id?.toString()
          );
        } else {
          finalTx = updated;
          console.info(
            "PointsTransaction updated (atomic):",
            finalTx._id?.toString(),
            "status=",
            finalTx.status
          );
        }
      } catch (err) {
        console.error(
          "Failed to update PointsTransaction status atomically:",
          err
        );
        throw err;
      }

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
          stripePaymentId:
            tx.stripePaymentIntentId || stripeSession.payment_intent,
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
