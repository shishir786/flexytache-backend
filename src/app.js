import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));

app.use(cookieParser());

// todo: routes
import authRoutes from "./auth/auth.routes.js";
import bookingRouter from "./bookings/booking.routes.js";
import serviceRouter from "./services/service.routes.js";
import userRouter from "./users/user.routes.js";

const prefix = "/api/v1";

// info: routes declaration
app.use(`${prefix}/auth`, authRoutes);
app.use(`${prefix}/users`, userRouter);
app.use(`${prefix}/bookings`, bookingRouter);
app.use(`${prefix}/services`, serviceRouter);

export default app;
