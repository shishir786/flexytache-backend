import express from "express";
import {
  createReport,
  getAllReports,
  getReportById,
  resolveReport,
} from "./report.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = express.Router();

// User route
router.post("/", verifyJWT, upload.single("attachment"), createReport);

// Admin routes
router.get("/admin", verifyAdminJWT, getAllReports);
router.get("/admin/:id", verifyAdminJWT, getReportById);
router.put("/admin/:id/resolve", verifyAdminJWT, resolveReport);

export default router;
