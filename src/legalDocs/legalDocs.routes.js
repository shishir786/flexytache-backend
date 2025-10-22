import { Router } from "express";
import {
  requirePermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
import {
  getAboutUs,
  getAllLegalDocuments,
  getLegalDocument,
  getPrivacyPolicy,
  getTermsAndConditions,
  updateLegalDocument,
} from "./legalDocs.controller.js";

const router = Router();

router
  .route("/admin/:type")
  .get(verifyAdminJWT, requirePermission("manage_legaldocs"), getLegalDocument)
  .patch(
    verifyAdminJWT,
    requirePermission("manage_legaldocs"),
    updateLegalDocument
  );

router
  .route("/admin")
  .get(
    verifyAdminJWT,
    requirePermission("manage_legaldocs"),
    getAllLegalDocuments
  );

router.route("/privacy-policy").get(getPrivacyPolicy);
router.route("/terms-conditions").get(getTermsAndConditions);
router.route("/about-us").get(getAboutUs);
router.route("/").get(getAllLegalDocuments);

// Generic public route
router.route("/:type").get(getLegalDocument);

export default router;
