import mongoose from "mongoose";

const providerPaymentAccountSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },
    accountType: {
      type: String,
      enum: ["stripe", "bank_transfer", "paypal"],
      required: true,
    },
    accountDetails: {
      // For Stripe
      stripeAccountId: {
        type: String,
        sparse: true, // Only for stripe accounts
      },
      stripeConnectStatus: {
        type: String,
        enum: ["pending", "verified", "rejected", "restricted"],
        default: "pending",
      },

      // For Bank Transfer
      bankName: String,
      accountHolderName: String,
      accountNumber: String,
      iban: String,
      swiftCode: String,
      routingNumber: String,
      accountType: {
        type: String,
        enum: ["checking", "savings"],
      },

      // For PayPal
      paypalEmail: String,
      paypalAccountId: String,

      // Common fields
      currency: {
        type: String,
        default: "EUR",
      },
      country: String,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected", "requires_action"],
      default: "verified", // Auto-verify accounts when added
    },
    verificationDetails: {
      verifiedAt: Date,
      verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
      },
      rejectionReason: String,
      documentsRequired: [String],
      documentsSubmitted: [
        {
          documentType: String,
          documentUrl: String,
          uploadedAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    metadata: {
      type: Object,
      default: {},
    },
    lastUsedAt: Date,
  },
  {
    timestamps: true,
  }
);

// Compound indexes
providerPaymentAccountSchema.index({ providerId: 1, accountType: 1 });
providerPaymentAccountSchema.index({ providerId: 1, isDefault: 1 });
providerPaymentAccountSchema.index({ verificationStatus: 1 });

// Virtual for display name
providerPaymentAccountSchema.virtual("displayName").get(function () {
  switch (this.accountType) {
    case "stripe":
      return `Stripe Account (${this.accountDetails.stripeConnectStatus})`;
    case "bank_transfer":
      return `${this.accountDetails.bankName} - ****${this.accountDetails.accountNumber?.slice(-4) || ""}`;
    case "paypal":
      return `PayPal - ${this.accountDetails.paypalEmail}`;
    default:
      return "Unknown Account";
  }
});

// Instance method to check if account is ready for withdrawals
providerPaymentAccountSchema.methods.isReadyForWithdrawal = function () {
  if (!this.isActive) return false;

  switch (this.accountType) {
    case "stripe":
      return this.accountDetails.stripeAccountId;
    case "bank_transfer":
      return (
        this.accountDetails.bankName &&
        this.accountDetails.accountNumber &&
        this.accountDetails.accountHolderName
      );
    case "paypal":
      return this.accountDetails.paypalEmail;
    default:
      return false;
  }
};

// Instance method to get safe account details (without sensitive info)
providerPaymentAccountSchema.methods.getSafeDetails = function () {
  const safeDetails = {
    _id: this._id,
    accountType: this.accountType,
    verificationStatus: this.verificationStatus,
    isDefault: this.isDefault,
    isActive: this.isActive,
    displayName: this.displayName,
    isReadyForWithdrawal: this.isReadyForWithdrawal(),
    createdAt: this.createdAt,
    lastUsedAt: this.lastUsedAt,
  };

  switch (this.accountType) {
    case "stripe":
      safeDetails.stripeStatus = this.accountDetails.stripeConnectStatus;
      break;
    case "bank_transfer":
      safeDetails.bankName = this.accountDetails.bankName;
      safeDetails.accountLastFour =
        this.accountDetails.accountNumber?.slice(-4);
      safeDetails.accountHolderName = this.accountDetails.accountHolderName;
      break;
    case "paypal":
      safeDetails.paypalEmail = this.accountDetails.paypalEmail;
      break;
  }

  return safeDetails;
};

// Static method to get provider's default account
providerPaymentAccountSchema.statics.getDefaultAccount = async function (
  providerId,
  accountType = null
) {
  const query = { providerId, isActive: true };

  if (accountType) {
    query.accountType = accountType;
  }

  // First try to get default account
  let account = await this.findOne({ ...query, isDefault: true });

  // If no default, get the first active account
  if (!account) {
    account = await this.findOne({ ...query });
  }

  return account;
};

// Static method to get provider's verified accounts
providerPaymentAccountSchema.statics.getVerifiedAccounts = async function (
  providerId
) {
  return await this.find({
    providerId,
    isActive: true,
  }).sort({ isDefault: -1, lastUsedAt: -1 });
};

// Pre-save middleware to ensure only one default account per provider per type
providerPaymentAccountSchema.pre("save", async function (next) {
  if (this.isDefault && this.isModified("isDefault")) {
    // Remove default status from other accounts of same type
    await this.constructor.updateMany(
      {
        providerId: this.providerId,
        accountType: this.accountType,
        _id: { $ne: this._id },
      },
      { $set: { isDefault: false } }
    );
  }
  next();
});

// Method to validate account details based on type
providerPaymentAccountSchema.methods.validateAccountDetails = function () {
  const errors = [];

  switch (this.accountType) {
    case "stripe":
      if (!this.accountDetails.stripeAccountId) {
        errors.push("Stripe account ID is required");
      }
      break;

    case "bank_transfer":
      if (!this.accountDetails.bankName) errors.push("Bank name is required");
      if (!this.accountDetails.accountNumber)
        errors.push("Account number is required");
      if (!this.accountDetails.accountHolderName)
        errors.push("Account holder name is required");
      if (!this.accountDetails.country) errors.push("Country is required");
      break;

    case "paypal":
      if (!this.accountDetails.paypalEmail) {
        errors.push("PayPal email is required");
      } else if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.accountDetails.paypalEmail)
      ) {
        errors.push("Valid PayPal email is required");
      }
      break;
  }

  return errors;
};

const ProviderPaymentAccount = mongoose.model(
  "ProviderPaymentAccount",
  providerPaymentAccountSchema
);

export { ProviderPaymentAccount };
