import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import path from "path";

const app = express();

// 🧠 CORS setup (multi-domain safe)
const allowedOrigins = process.env.CORS_ORIGIN.split(",");

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow server-to-server, Postman, curl (no origin)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("❌ CORS blocked:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// 🧠 JSON parser (keep rawBody for Stripe)
app.use(
  express.json({
    limit: "16kb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.use(express.urlencoded({ extended: true, limit: "16kb" }));

// 🧠 Static files
app.use(
  "/api/v1/images",
  express.static(path.join(process.cwd(), "public", "images"))
);

// Serve uploaded videos publicly
app.use(
  "/api/v1/videos",
  express.static(path.join(process.cwd(), "public", "videos"))
);

app.use(cookieParser());

// 🧠 Routes
const prefix = "/api/v1";

import adminRouter from "./admin/admin.routes.js";
import authRoutes from "./auth/auth.routes.js";
import blogsRouter from "./blogs/blogs.routes.js";
import conversationRoutes from "./conversation/conversation.route.js";
import legalDocsRouter from "./legalDocs/legalDocs.routes.js";
import loyaltyRouter from "./loyalty/loyalty.routes.js";
import messageRoutes from "./messages/message.routes.js";
import noteRouter from "./notes/note.routes.js";
import notificationRouter from "./notifications/notifications.routes.js";
import payoutRouter from "./payouts/payout.routes.js";
import pointsRouter from "./points/points.routes.js";
import providerBookingRouter from "./providerBookings/providerBooking.routes.js";
import providerProjectsRouter from "./providerProjects/providerProjects.routes.js";
import serviceRouter from "./providerServices/service.routes.js";
import reportRouter from "./reports/report.routes.js";
import reviewRouter from "./reviews/review.routes.js";
import serviceCategoryRouter from "./serviceCategories/serviceCategory.routes.js";
import subscriptionRouter from "./subscriptions/subscription.routes.js";
import transactionRouter from "./transactions/transaction.routes.js";
import bookingRouter from "./userBookings/booking.routes.js";
import userRouter from "./users/user.routes.js";
import paymentHandleRouter from "./payment-handle/payment-handle.routes.js";
import contactRouter from "./contact/contact.routes.js";
import trustedCompaniesRouter from "./trustedCompanies/trustedCompany.routes.js";

app.use(`${prefix}/admin`, adminRouter);
app.use(`${prefix}/auth`, authRoutes);
app.use(`${prefix}/users`, userRouter);
app.use(`${prefix}/provider-bookings`, providerBookingRouter);
app.use(`${prefix}/provider-projects`, providerProjectsRouter);
app.use(`${prefix}/bookings`, bookingRouter);
app.use(`${prefix}/services`, serviceRouter);
app.use(`${prefix}/service-categories`, serviceCategoryRouter);
app.use(`${prefix}/subscriptions`, subscriptionRouter);
app.use(`${prefix}/reviews`, reviewRouter);
app.use(`${prefix}/notes`, noteRouter);
app.use(`${prefix}/legal`, legalDocsRouter);
app.use(`${prefix}/blogs`, blogsRouter);
app.use(`${prefix}/payouts`, payoutRouter);
app.use(`${prefix}/points`, pointsRouter);
app.use(`${prefix}/loyalty`, loyaltyRouter);
app.use(`${prefix}/notifications`, notificationRouter);
app.use(`${prefix}/transactions`, transactionRouter);
app.use(`${prefix}/reports`, reportRouter);
app.use(`${prefix}/conversations`, conversationRoutes);
app.use(`${prefix}/messages`, messageRoutes);
app.use(`${prefix}/payment`, paymentHandleRouter);
app.use(`${prefix}/contact`, contactRouter);
app.use(`${prefix}/trusted-companies`, trustedCompaniesRouter);

// 🧠 Global Error Handler - MUST be after all routes
app.use((err, req, res, next) => {
  console.error("Global error handler:", err);

  // If it's an apiError, return JSON
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors || [],
      stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    });
  }

  // For other errors, return generic error
  return res.status(500).json({
    success: false,
    message: "Internal Server Error",
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
});

// 🧠 404 Handler - Fixed route pattern
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

export default app;
