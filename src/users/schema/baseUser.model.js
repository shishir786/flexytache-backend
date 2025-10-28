import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Schema } from "mongoose";

// Base Schema (common fields)
const baseUserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    fullname: { type: String, required: true, trim: true },
    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      validate: {
        validator: function (v) {
          // French mobile number validation
          // Accepts formats:
          // +33 6 12 34 56 78 (international with spaces)
          // +33612345678 (international without spaces)
          // 06 12 34 56 78 (national with spaces)
          // 0612345678 (national without spaces)
          const frenchMobileRegex =
            /^(?:\+33[\s\-]?[67]|0[67])(?:[\s\-]?\d{2}){4}$/;
          return frenchMobileRegex.test(v);
        },
        message:
          "Mobile number must be a valid French mobile number (06/07 or +33 6/7 format)",
      },
    },
    password: { type: String, required: true, minlength: 6 },
    avatar: { type: String, default: "" },
    points: { type: Number, default: 0, min: 0 },
    isPremiumMember: { type: Boolean, default: false },
    premiumMembershipExpiry: { type: Date },
    stripeAccountId: { type: String, required: false },
    currentSubscription: {
      type: Schema.Types.ObjectId,
      ref: "Subscription",
    },
    role: {
      type: String,
      enum: ["user", "provider"],
      default: "user",
    },
    refreshToken: { type: String },
  },
  { timestamps: true }
);

//  hash password before saving
baseUserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

//  password check
baseUserSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

// JWT tokens
baseUserSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      email: this.email,
      fullname: this.fullname,
      role: this.role, // Use role from database
    },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
  );
};

baseUserSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      role: this.role, // Use role from database
    },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );
};

// Premium membership methods
baseUserSchema.methods.activatePremiumMembership = function (
  expiryDate,
  subscriptionId
) {
  this.isPremiumMember = true;
  this.premiumMembershipExpiry = expiryDate;
  this.currentSubscription = subscriptionId;
  return this.save();
};

baseUserSchema.methods.deactivatePremiumMembership = function () {
  this.isPremiumMember = false;
  this.premiumMembershipExpiry = null;
  this.currentSubscription = null;
  return this.save();
};

baseUserSchema.methods.checkPremiumMembershipStatus = function () {
  if (!this.isPremiumMember || !this.premiumMembershipExpiry) {
    return false;
  }

  const now = new Date();
  const isActive = this.premiumMembershipExpiry > now;

  // If expired, deactivate premium membership
  if (!isActive && this.isPremiumMember) {
    this.deactivatePremiumMembership();
  }

  return isActive;
};

baseUserSchema.methods.getPremiumMembershipDaysRemaining = function () {
  if (!this.isPremiumMember || !this.premiumMembershipExpiry) {
    return 0;
  }

  const now = new Date();
  const expiry = new Date(this.premiumMembershipExpiry);
  const diffTime = expiry - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return Math.max(0, diffDays);
};

export default baseUserSchema;
