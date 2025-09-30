import mongoose from "mongoose";

const passwordResetSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    hashedOTP: {
      type: String,
      required: true,
    },
    otpCreatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    otpExpiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastAttempt: {
      type: Date,
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    // Auto-delete documents after 1 hour (3600 seconds)
    expireAfterSeconds: 3600,
  }
);

// Index for faster lookups
passwordResetSchema.index({ email: 1 });
passwordResetSchema.index({ otpExpiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to clean expired OTPs
passwordResetSchema.statics.cleanExpiredOTPs = async function () {
  const now = new Date();
  return await this.deleteMany({
    $or: [{ otpExpiresAt: { $lt: now } }, { isUsed: true }],
  });
};

// Static method to find active OTP
passwordResetSchema.statics.findActiveOTP = async function (email) {
  const now = new Date();
  return await this.findOne({
    email: email,
    otpExpiresAt: { $gt: now },
    isUsed: false,
  });
};

const PasswordReset = mongoose.model("PasswordReset", passwordResetSchema);

export default PasswordReset;
