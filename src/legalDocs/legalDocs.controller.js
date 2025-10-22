import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { LegalDocument } from "./schema/legalDocument.model.js";

const VALID_DOC_TYPES = ["privacy-policy", "terms-conditions", "about-us"];

// Update legal document (Admin only) - Creates if doesn't exist
const updateLegalDocument = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const { content } = req.body;
  if (!content) {
    throw new apiError(400, "Content is required");
  }

  // Validate type
  if (!VALID_DOC_TYPES.includes(type)) {
    throw new apiError(
      400,
      "Invalid document type. Must be 'privacy-policy' or 'terms-conditions'"
    );
  }

  // Find and update or create new document
  const document = await LegalDocument.findOneAndUpdate(
    { type },
    { type, content },
    { upsert: true, new: true }
  );

  return res
    .status(200)
    .json(
      new apiResponse(200, document, "Legal document updated successfully")
    );
});

// Get legal document - Admin gets full info, Public gets limited info
const getLegalDocument = asyncHandler(async (req, res) => {
  const { type } = req.params;

  // Validate type
  if (!VALID_DOC_TYPES.includes(type)) {
    throw new apiError(
      400,
      "Invalid document type. Must be 'privacy-policy' or 'terms-conditions'"
    );
  }

  // Find the document. A GET request should not create data.
  const document = await LegalDocument.findOne({ type });

  if (!document) {
    throw new apiError(404, `Document of type '${type}' not found.`);
  }
  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        document,
        `${type.replace("-", " ")} retrieved successfully`
      )
    );
});

// Get all legal documents
const getAllLegalDocuments = asyncHandler(async (req, res) => {
  // Find all documents. A GET request should not create data.
  const documents = await LegalDocument.find({
    type: { $in: VALID_DOC_TYPES },
  });

  return res
    .status(200)
    .json(
      new apiResponse(200, documents, "Legal documents retrieved successfully")
    );
});

// Get privacy policy (Public convenience method)
const getPrivacyPolicy = asyncHandler(async (req, res) => {
  const document = await LegalDocument.findOne({ type: "privacy-policy" });
  if (!document) {
    throw new apiError(404, "Privacy policy not found.");
  }
  return res
    .status(200)
    .json(
      new apiResponse(200, document, "Privacy policy retrieved successfully")
    );
});

// Get terms and conditions (Public convenience method)
const getTermsAndConditions = asyncHandler(async (req, res) => {
  const document = await LegalDocument.findOne({ type: "terms-conditions" });
  if (!document) {
    throw new apiError(404, "Terms and conditions not found.");
  }
  return res
    .status(200)
    .json(
      new apiResponse(
        200,
        document,
        "Terms and conditions retrieved successfully"
      )
    );
});

// Get About Us (Public convenience method)
const getAboutUs = asyncHandler(async (req, res) => {
  const document = await LegalDocument.findOne({ type: "about-us" });
  if (!document) {
    throw new apiError(404, "About Us document not found.");
  }
  return res
    .status(200)
    .json(new apiResponse(200, document, "About Us retrieved successfully"));
});

export {
  getAboutUs,
  getAllLegalDocuments,
  getLegalDocument,
  getPrivacyPolicy,
  getTermsAndConditions,
  updateLegalDocument,
};
