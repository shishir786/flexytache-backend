import mongoose from "mongoose";

const { Schema } = mongoose;

const trustedCompanySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    logo: {
      type: String, // URL path to local public images or remote URL
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

trustedCompanySchema.index({ sortOrder: 1 });

export const TrustedCompany = mongoose.model(
  "TrustedCompany",
  trustedCompanySchema
);
