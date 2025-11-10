import { Router } from "express";
import {
  verifyAdminJWT,
  requirePermission,
} from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createTrustedCompany,
  deleteTrustedCompany,
  getAllTrustedCompanies,
  getTrustedCompany,
} from "./trustedCompany.controller.js";

const router = Router();

// Public
router.route("/").get(getAllTrustedCompanies);
router.route("/:id").get(getTrustedCompany);

// Protected (admin)
router.use(verifyAdminJWT);

router
  .route("/")
  .post(
    requirePermission("manage_trusted_companies"),
    upload.fields([{ name: "logo", maxCount: 1 }]),
    createTrustedCompany
  );

router
  .route("/:id")
  .delete(requirePermission("manage_trusted_companies"), deleteTrustedCompany);

export default router;
