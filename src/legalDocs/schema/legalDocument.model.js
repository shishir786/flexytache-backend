import mongoose, { Schema } from "mongoose";

const legalDocumentSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["privacy-policy", "terms-conditions"],
      required: true,
      unique: true,
    },
    content: {
      type: String,
      required: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

export const LegalDocument = mongoose.model(
  "LegalDocument",
  legalDocumentSchema
);
