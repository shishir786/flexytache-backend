import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import path from "path";

const app = express();

// 🧠 CORS setup
app.use(
  cors({
    origin: true,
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

export default app;
