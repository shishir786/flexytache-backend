import { Router } from "express";
import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
import {
  getAllLegalDocuments,
  getLegalDocument,
  getPrivacyPolicy,
  getTermsAndConditions,
  updateLegalDocument,
} from "./legalDocs.controller.js";

const router = Router();


router
  .route("/admin/:type")
  .get(verifyAdminJWT, getLegalDocument)
  .patch(verifyAdminJWT, updateLegalDocument);

router.route("/admin").get(verifyAdminJWT, getAllLegalDocuments);

router.route("/privacy-policy").get(getPrivacyPolicy);
router.route("/terms-conditions").get(getTermsAndConditions);
router.route("/").get(getAllLegalDocuments);

// Generic public route
router.route("/:type").get(getLegalDocument);

export default router;
