import PaymentService from "./payment-handle.service.js";
import paymentgateways from "./schema/payment.model.js";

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
  const { price, pointId } = req.body;

  const result = await PaymentService.createCheckoutSessionForSubscription(
    userId,
    {
      price,
      pointId,
    }
  );

  return res
    .status(200)
    .json(
      new apiResponse(200, result, "Checkout session created successfully")
    );
});

// provider-directed checkout session removed (not required)

// --- Webhook Handler ---
const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (!signature) {
    throw new apiError(400, "Missing stripe signature");
  }

  let event;

  try {
    let payload = req.rawBody || req.body;

    if (!payload) {
      throw new apiError(
        400,
        "Raw body not available for webhook signature verification"
      );
    }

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

// --- Customer Payment History by Stripe Customer ID ---
const getPaymentsByStripeCustomerId = asyncHandler(async (req, res) => {
  const { stripeCustomerId } = req.params;

  if (!stripeCustomerId) {
    throw new apiError("Stripe customer ID is required", 400);
  }

  const payments =
    await PaymentService.findPaymentsByStripeCustomerId(stripeCustomerId);

  return res
    .status(200)
    .json(
      new apiResponse(200, payments, "Payment history retrieved successfully")
    );
});

// --- Get Stripe Customer Details ---
const getStripeCustomerDetails = asyncHandler(async (req, res) => {
  const { stripeCustomerId } = req.params;

  if (!stripeCustomerId) {
    throw new apiError("Stripe customer ID is required", 400);
  }

  const customer = await PaymentService.getStripeCustomer(stripeCustomerId);

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        customer,
        "Stripe customer details retrieved successfully"
      )
    );
});

// --- ADMIN: Get all payment gateway records (paginated / filterable)
const getAllPaymentGateways = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || "1", 10));
  const limit = Math.min(
    200,
    Math.max(1, parseInt(req.query.limit || "20", 10))
  );

  const filter = {};
  if (req.query.payment_status)
    filter.payment_status = req.query.payment_status;
  if (req.query.userId) filter.userId = req.query.userId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.userType) filter.userType = req.query.userType;

  const sortBy = req.query.sortBy || "createdAt";
  const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

  // Default behavior: newest first (createdAt desc). If the caller
  // explicitly provides a sortBy parameter we'll respect it along with
  // sortOrder; otherwise enforce createdAt desc.
  const sort = req.query.sortBy ? { [sortBy]: sortOrder } : { createdAt: -1 };

  const total = await paymentgateways.countDocuments(filter);
  const data = await paymentgateways
    .find(filter)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        { total, page, limit, data },
        "Payment gateways retrieved successfully"
      )
    );
});

// Helper: map record to flat row
const mapPaymentRecordToRow = (rec) => {
  return {
    id: rec._id?.toString?.() || "",
    sessionId: rec.sessionId || "",
    userId: rec.userId?.toString?.() || rec.userId || "",
    userType: rec.userType || "",
    payment_status: rec.payment_status || "",
    price: rec.price ?? "",
    currency: rec.currency || "",
    payable_name: rec.payable_name || "",
    payable_email: rec.payable_email || "",
    payment_intent: rec.payment_intent || "",
    stripeCustomerId: rec.stripeCustomerId || "",
    stripePaymentIntentId: rec.stripePaymentIntentId || "",
    country: rec.country || "",
    createdAt: rec.createdAt ? new Date(rec.createdAt).toISOString() : "",
    updatedAt: rec.updatedAt ? new Date(rec.updatedAt).toISOString() : "",
  };
};

// --- ADMIN: CSV download
const downloadPaymentGatewaysCSV = asyncHandler(async (req, res) => {
  // reuse same filtering logic as getAllPaymentGateways
  const filter = {};
  if (req.query.payment_status)
    filter.payment_status = req.query.payment_status;
  if (req.query.userId) filter.userId = req.query.userId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.userType) filter.userType = req.query.userType;

  const rows = await paymentgateways
    .find(filter)
    .sort({ createdAt: -1 })
    .lean();

  const mapped = rows.map(mapPaymentRecordToRow);

  // Build CSV
  const headers = [
    "id",
    "sessionId",
    "userId",
    "userType",
    "payment_status",
    "price",
    "currency",
    "payable_name",
    "payable_email",
    "payment_intent",
    "stripeCustomerId",
    "stripePaymentIntentId",
    "country",
    "createdAt",
    "updatedAt",
  ];

  const escapeCell = (val) => {
    if (val === null || val === undefined) return "";
    const s = String(val);
    if (s.includes(",") || s.includes("\n") || s.includes('"')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [headers.join(",")];
  for (const r of mapped) {
    const line = headers.map((h) => escapeCell(r[h])).join(",");
    lines.push(line);
  }

  const filename = `paymentgateways_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(lines.join("\n"));
});

// --- ADMIN: XLSX download (uses exceljs available in dependencies)
const downloadPaymentGatewaysXLSX = asyncHandler(async (req, res) => {
  const excelModule = await import("exceljs");
  const ExcelJS = excelModule?.default || excelModule;

  const filter = {};
  if (req.query.payment_status)
    filter.payment_status = req.query.payment_status;
  if (req.query.userId) filter.userId = req.query.userId;
  if (req.query.sessionId) filter.sessionId = req.query.sessionId;
  if (req.query.userType) filter.userType = req.query.userType;

  const rows = await paymentgateways
    .find(filter)
    .sort({ createdAt: -1 })
    .lean();
  const mapped = rows.map(mapPaymentRecordToRow);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("PaymentGateways");

  const columns = [
    { header: "ID", key: "id", width: 36 },
    { header: "Session ID", key: "sessionId", width: 36 },
    { header: "User ID", key: "userId", width: 36 },
    { header: "User Type", key: "userType", width: 12 },
    { header: "Status", key: "payment_status", width: 12 },
    { header: "Price", key: "price", width: 12 },
    { header: "Currency", key: "currency", width: 8 },
    { header: "Payable Name", key: "payable_name", width: 24 },
    { header: "Payable Email", key: "payable_email", width: 30 },
    { header: "Payment Intent", key: "payment_intent", width: 36 },
    { header: "Stripe Customer ID", key: "stripeCustomerId", width: 36 },
    {
      header: "Stripe PaymentIntent ID",
      key: "stripePaymentIntentId",
      width: 36,
    },
    { header: "Country", key: "country", width: 16 },
    { header: "Created At", key: "createdAt", width: 24 },
    { header: "Updated At", key: "updatedAt", width: 24 },
  ];

  sheet.columns = columns;

  // Add rows
  mapped.forEach((r) => sheet.addRow(r));

  // Style header
  sheet.getRow(1).font = { bold: true };

  const filename = `paymentgateways_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.xlsx`;
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

  await workbook.xlsx.write(res);
  res.end();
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
  getPaymentsByStripeCustomerId,
  getStripeCustomerDetails,
  getAllPaymentGateways,
  // CSV / XLSX exports
  downloadPaymentGatewaysCSV,
  downloadPaymentGatewaysXLSX,
};

export default paymentController;
