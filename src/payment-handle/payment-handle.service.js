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
import { Payout } from "../payouts/schema/payout.model.js";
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

    // Resolve the id against both User and Provider collections so a
    // subscription created by a provider or a regular user is accepted.
    let user = await User.findOne(
      { _id: userId },
      { stripeAccountId: 1, email: 1 }
    )
      .lean()
      .session(session);
    let userType = "User";

    if (!user) {
      const provider = await Provider.findOne(
        { _id: userId },
        { stripeAccountId: 1, email: 1 }
      )
        .lean()
        .session(session);
      if (provider) {
        user = provider;
        userType = "Provider";
      }
    }

    if (!user) {
      throw new apiError(404, "User or Provider not found or not verified", "");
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
    // Include resolved userType so downstream systems can distinguish provider vs user
    safeMetadata.userType = userType || "User";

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
      userType,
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

// Create a Checkout Session specifically for Stripe recurring subscriptions
const createCheckoutSessionForStripeSubscription = async (
  userId,
  {
    priceValue, // in main currency units (e.g., 4.99)
    currency = "EUR",
    productName = "Premium Subscription",
    successUrl,
    cancelUrl,
    metadata = {},
    interval = "month",
    intervalCount = 1,
  }
) => {
  try {
    // Ensure metadata values are strings
    const safeMetadata = {};
    Object.entries(metadata || {}).forEach(([k, v]) => {
      try {
        safeMetadata[k] = typeof v === "string" ? v : String(v);
      } catch (e) {
        safeMetadata[k] = "";
      }
    });
    safeMetadata.userId = userId?.toString?.() || String(userId);

    // Build a subscription-style price_data for Checkout
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: (currency || "EUR").toLowerCase(),
            product_data: { name: productName },
            recurring: { interval: interval, interval_count: intervalCount },
            unit_amount: Math.round((priceValue || 0) * 100),
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      metadata: safeMetadata,
      success_url:
        successUrl ||
        `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || `${process.env.FRONTEND_URL}/payment-cancel`,
    });

    // Persist minimal payment record for reconciliation
    try {
      await paymentgateways.findOneAndUpdate(
        { sessionId: session.id },
        {
          $set: {
            sessionId: session.id,
            userId: safeMetadata.userId || null,
            payment_status: session.payment_status || "unpaid",
            price: priceValue || 0,
            currency: session.currency,
            payable_email: session.customer_details?.email || "",
            payable_name: session.customer_details?.name || "",
            userType: safeMetadata.userType || "User",
          },
        },
        { new: true, upsert: true }
      );
    } catch (e) {
      console.warn(
        "Failed to create payment record for subscription session",
        e
      );
    }

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      raw: { id: session.id, metadata: session.metadata },
    };
  } catch (err) {
    console.error("createCheckoutSessionForStripeSubscription error:", err);
    throw new apiError(
      502,
      `Failed to create subscription checkout session: ${err?.message || String(err)}`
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

// (provider-directed checkout session removed - not required)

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

      // If this was a subscription Checkout session, reconcile subscription now
      if (
        stripeSession.mode === "subscription" ||
        stripeSession.metadata?.subscriptionId
      ) {
        try {
          const { Subscription } = await import(
            "../subscriptions/schema/subscription.model.js"
          );

          const subscriptionId = stripeSession.metadata?.subscriptionId;
          let sub = null;
          if (subscriptionId) {
            sub = await Subscription.findById(subscriptionId);
          }

          if (!sub) {
            // try lookup by session id
            sub = await Subscription.findOne({
              paymentReference: stripeSession.id,
            });
          }

          if (sub) {
            if (sub.status !== "active") {
              sub.status = "active";
              sub.paymentReference = stripeSession.id;
              sub.stripeSubscriptionId =
                stripeSession.subscription || sub.stripeSubscriptionId;
              await sub.save();

              const UserModel = sub.userType === "user" ? User : Provider;
              const user = await UserModel.findById(sub.user);
              if (user) {
                await user.activatePremiumMembership(sub.endDate, sub._id);

                // Ensure payment record reflects the successful subscription checkout
                try {
                  const pg = await paymentgateways.findOneAndUpdate(
                    { sessionId: stripeSession.id },
                    {
                      $set: {
                        userId:
                          sub.user || stripeSession.metadata?.userId || null,
                        payable_name:
                          stripeSession.customer_details?.name || "",
                        payable_email:
                          stripeSession.customer_details?.email || "",
                        payment_intent:
                          stripeSession.payment_intent ||
                          sub.stripeSubscriptionId ||
                          null,
                        payment_status: stripeSession.payment_status || "paid",
                        country:
                          stripeSession.customer_details?.address?.country ||
                          "",
                      },
                    },
                    { new: true, upsert: true }
                  );
                  console.info(
                    "paymentgateways upsert (subscription webhook):",
                    {
                      sessionId: stripeSession.id,
                      doc: pg
                        ? {
                            _id: pg._id,
                            payment_status: pg.payment_status,
                            userId: pg.userId,
                          }
                        : null,
                    }
                  );
                } catch (err) {
                  console.error(
                    "Failed to update paymentgateways for subscription webhook:",
                    err
                  );
                }

                // create transaction
                try {
                  await TransactionService.createSubscriptionTransaction({
                    userId: user._id,
                    userType: sub.userType === "provider" ? "Provider" : "User",
                    amount: sub.amount,
                    subscriptionId: sub._id,
                    planType: sub.configSnapshot?.planType || "premium",
                    duration: sub.configSnapshot?.durationDays || null,
                    startDate: sub.startDate,
                    endDate: sub.endDate,
                    paymentMethod: "stripe",
                    stripePaymentId:
                      stripeSession.subscription ||
                      stripeSession.payment_intent,
                    gatewayFee: 0,
                    description: `Purchased premium subscription (${sub.configSnapshot?.durationDays || "n/a"} days)`,
                    status: "completed",
                    completedAt: new Date(),
                  });
                } catch (err) {
                  console.error(
                    "Failed to create subscription transaction after webhook:",
                    err
                  );
                }

                // notify admins
                try {
                  await NotificationService.notifyAllAdmins({
                    type: "subscription_purchase",
                    title: "🛡️ Premium Subscription Activated",
                    message: `User ${user.fullname} activated subscription (${sub._id}).`,
                    relatedData: { userId: user._id, subscriptionId: sub._id },
                  });
                } catch (err) {
                  console.error(
                    "Failed to notify admins after subscription activation:",
                    err
                  );
                }

                // First subscription bonus for users
                if (sub.userType === "user") {
                  try {
                    const subscriptionCount = await Subscription.countDocuments(
                      { user: sub.user, userModel: "User" }
                    );
                    if (subscriptionCount === 1) {
                      await user.addPoints(10);
                      console.log(
                        `🎉 First subscription bonus awarded to ${user.email}`
                      );
                    }
                  } catch (err) {
                    console.error(
                      "Failed to award first subscription bonus:",
                      err
                    );
                  }
                }
              }
            }
            return { handled: true };
          }
        } catch (err) {
          console.error(
            "Error reconciling subscription from checkout session:",
            err
          );
          // fallthrough to points handling when subscription reconciliation fails
        }
      }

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
          // Use sessionId as the canonical upsert key. Including userId in the
          // query can cause mismatches if the stored userId type differs
          // between session creation and webhook processing.
          // Determine canonical user id and userType: prefer userId, fall back to providerId
          const canonicalUserId =
            stripeSession.metadata?.userId ||
            stripeSession.metadata?.providerId ||
            null;
          const canonicalUserType = stripeSession.metadata?.providerId
            ? "Provider"
            : "User";

          const recordedPayment = await paymentgateways.findOneAndUpdate(
            { sessionId: stripeSession.id },
            {
              $set: {
                userId: canonicalUserId,
                userType: canonicalUserType,
                payable_name: stripeSession.customer_details?.name || "",
                payable_email: stripeSession.customer_details?.email || "",
                payment_intent: stripeSession.payment_intent,
                payment_status: stripeSession.payment_status || "paid",
                country: stripeSession.customer_details?.address?.country || "",
                // Store Stripe customer ID and payment intent for future reference
                stripeCustomerId: stripeSession.customer || null,
                stripePaymentIntentId: stripeSession.payment_intent || null,
              },
            },
            { new: true, upsert: true }
          );

          // Log what was written so we can debug unpaid vs paid mismatches
          try {
            console.info("paymentgateways upsert (webhook-create):", {
              sessionId: stripeSession.id,
              doc: recordedPayment
                ? {
                    _id: recordedPayment._id,
                    payment_status: recordedPayment.payment_status,
                    userId: recordedPayment.userId,
                  }
                : null,
            });
          } catch (e) {}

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

        // If this session is for a payout (admin created checkout), handle payout here and skip PointsTransaction
        const payoutIdMeta = stripeSession.metadata?.payoutId;
        if (payoutIdMeta) {
          try {
            const { Payout } = await import(
              "../payouts/schema/payout.model.js"
            );
            const payout = await Payout.findById(payoutIdMeta);
            if (
              payout &&
              (payout.status === "approved" || payout.status === "pending")
            ) {
              // Mark completed and persist Stripe session/payment intent
              payout.status = "completed";
              payout.completedDate = new Date();
              payout.stripePaymentIntentId =
                stripeSession.payment_intent || payout.stripePaymentIntentId;
              payout.stripeCheckoutSessionId =
                stripeSession.id || payout.stripeCheckoutSessionId;
              await payout.save();

              console.log(
                `✅ Payout ${payoutIdMeta} completed automatically via checkout.session webhook`
              );

              // Create payout transaction record
              try {
                const TransactionService = (
                  await import("../transactions/transaction.service.js")
                ).default;
                await TransactionService.createPayoutTransaction({
                  providerId: payout.providerId,
                  amountInEuros: payout.amountInEuros,
                  requestedPoints: payout.requestedPoints,
                  pointToEuroRate: payout.pointToEuroRate,
                  payoutId: payout._id,
                  description: `Payout completed via checkout.session webhook for ${payout.requestedPoints} points`,
                  status: "completed",
                  completedAt: payout.completedDate,
                  stripePaymentIntentId: stripeSession.payment_intent || null,
                });
              } catch (txErr) {
                console.error(
                  "Failed to create payout transaction record (checkout.session):",
                  txErr
                );
              }

              // Update provider tally
              try {
                const { Provider } = await import(
                  "../users/schema/provider.model.js"
                );
                await Provider.findByIdAndUpdate(payout.providerId, {
                  $inc: { payouts: payout.requestedPoints },
                });
              } catch (provErr) {
                console.error(
                  "Failed to update provider payouts counter (checkout.session):",
                  provErr
                );
              }

              // Notify provider
              try {
                await NotificationService.createProviderNotification(
                  payout.providerId,
                  "withdrawal_approved",
                  {
                    title: "Withdrawal Completed",
                    message: `Your withdrawal request of ${payout.requestedPoints} points (€${payout.amountInEuros.toFixed(2)}) has been processed successfully.`,
                    priority: "high",
                    relatedData: {
                      payoutId: payout._id,
                      transactionReference: payout.transactionReference,
                      amountInEuros: payout.amountInEuros,
                      stripePaymentIntentId:
                        stripeSession.payment_intent || null,
                    },
                  }
                );
              } catch (notifErr) {
                console.error(
                  "Failed to send payout completion notification (checkout.session):",
                  notifErr
                );
              }

              return { handled: true, payout };
            }
          } catch (err) {
            console.error(
              "Error processing payout from checkout.session webhook:",
              err
            );
            return { handled: false };
          }
        }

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
        // Ensure we update the same payment document keyed by sessionId only.
        const updatedPayment = await paymentgateways.findOneAndUpdate(
          { sessionId: stripeSession.id },
          {
            $set: {
              userId: tx.user || stripeSession.metadata?.userId || null,
              payable_name: stripeSession.customer_details?.name || "",
              payable_email: stripeSession.customer_details?.email || "",
              payment_intent: stripeSession.payment_intent,
              payment_status: stripeSession.payment_status || "paid",
              country: stripeSession.customer_details?.address?.country || "",
            },
          },
          { new: true, upsert: true }
        );

        try {
          console.info("paymentgateways upsert (webhook-update):", {
            sessionId: stripeSession.id,
            doc: updatedPayment
              ? {
                  _id: updatedPayment._id,
                  payment_status: updatedPayment.payment_status,
                  userId: updatedPayment.userId,
                }
              : null,
          });
        } catch (e) {}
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

    // Handle PaymentIntent succeeded events for payout completion
    if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object;
      console.log("handleWebhookIntoDb: payment_intent.succeeded", {
        id: paymentIntent.id,
        metadata: paymentIntent.metadata,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        transfer_data: paymentIntent.transfer_data?.destination,
      });

      // Check if this PaymentIntent is for a payout by looking at metadata
      const payoutId = paymentIntent.metadata?.payoutId;
      if (payoutId) {
        try {
          const { Payout } = await import("../payouts/schema/payout.model.js");

          const payout = await Payout.findById(payoutId);
          if (payout && payout.status === "approved") {
            // Update payout status to completed
            payout.status = "completed";
            payout.completedDate = new Date();
            payout.stripePaymentIntentId = paymentIntent.id;
            await payout.save();

            console.log(
              `✅ Payout ${payoutId} completed automatically via webhook`
            );

            // Create completion transaction record
            try {
              const TransactionService = (
                await import("../transactions/transaction.service.js")
              ).default;
              await TransactionService.createPayoutTransaction({
                providerId: payout.providerId,
                amountInEuros: payout.amountInEuros,
                requestedPoints: payout.requestedPoints,
                pointToEuroRate: payout.pointToEuroRate,
                payoutId: payout._id,
                description: `Payout completed automatically via webhook for ${payout.requestedPoints} points`,
                status: "completed",
                completedAt: payout.completedDate,
                stripePaymentIntentId: paymentIntent.id,
              });
            } catch (txErr) {
              console.error(
                "Failed to create payout transaction record:",
                txErr
              );
            }

            // Update provider's total payouts counter
            try {
              const { Provider } = await import(
                "../users/schema/provider.model.js"
              );
              await Provider.findByIdAndUpdate(payout.providerId, {
                $inc: { payouts: payout.requestedPoints },
              });
            } catch (providerErr) {
              console.error(
                "Failed to update provider payouts counter:",
                providerErr
              );
            }

            // Send notification to provider
            try {
              await NotificationService.createProviderNotification(
                payout.providerId,
                "withdrawal_approved",
                {
                  title: "Withdrawal Completed",
                  message: `Your withdrawal request of ${payout.requestedPoints} points (€${payout.amountInEuros.toFixed(
                    2
                  )}) has been processed successfully.`,
                  priority: "high",
                  relatedData: {
                    payoutId: payout._id,
                    transactionReference: payout.transactionReference,
                    amountInEuros: payout.amountInEuros,
                    stripePaymentIntentId: paymentIntent.id,
                  },
                }
              );
            } catch (notifErr) {
              console.error(
                "Failed to send payout completion notification:",
                notifErr
              );
            }

            return { handled: true, payout: payout };
          }
        } catch (err) {
          console.error("Error processing payout PaymentIntent webhook:", err);
        }
      }

      // If no payout found, log and continue
      console.log(
        "PaymentIntent succeeded but no matching payout found:",
        paymentIntent.id
      );
      return { handled: false };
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

// -------------------- STRIPE CUSTOMER UTILITIES --------------------

/**
 * Retrieve customer information from Stripe using customer ID
 * @param {string} stripeCustomerId - The Stripe customer ID
 * @returns {Promise<Object>} - Stripe customer object
 */
const getStripeCustomer = async (stripeCustomerId) => {
  try {
    if (!stripeCustomerId) {
      throw new apiError("Stripe customer ID is required", 400);
    }

    const customer = await stripe.customers.retrieve(stripeCustomerId);
    return customer;
  } catch (error) {
    console.error("Error retrieving Stripe customer:", error);
    throw new apiError(`Failed to retrieve customer: ${error.message}`, 500);
  }
};

/**
 * Find payment records by Stripe customer ID
 * @param {string} stripeCustomerId - The Stripe customer ID
 * @returns {Promise<Array>} - Array of payment gateway records
 */
const findPaymentsByStripeCustomerId = async (stripeCustomerId) => {
  try {
    if (!stripeCustomerId) {
      throw new apiError("Stripe customer ID is required", 400);
    }

    const payments = await paymentgateways
      .find({
        stripeCustomerId: stripeCustomerId,
      })
      .sort({ createdAt: -1 });

    return payments;
  } catch (error) {
    console.error("Error finding payments by Stripe customer ID:", error);
    throw new apiError(`Failed to find payments: ${error.message}`, 500);
  }
};

// (rest of your Stripe payment creation, retrieval, webhook, and DB query logic remains identical to your TS version, just without types)

export default {
  createConnectedAccountAndOnboardingLinkIntoDb,
  updateOnboardingLinkIntoDb,
  // legacy name kept for backward compatibility
  createCheckoutSessionForSubscription,
  // new explicit export used by subscription controller
  createCheckoutSessionForStripeSubscription,
  createCheckoutSessionForPoints,
  handleWebhookIntoDb,
  reconcileCheckoutSession,
  getStripeCustomer,
  findPaymentsByStripeCustomerId,
  // ... (include all remaining methods exactly as in your TS file)
};
