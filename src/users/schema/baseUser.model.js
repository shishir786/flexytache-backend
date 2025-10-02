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
    avatar: { type: String, default: "" }, // local image url - optional
    isPremiumMember: { type: Boolean, default: false },
    role: {
      type: String,
      enum: ["user", "provider", "admin"],
      default: "user",
    },
    refreshToken: { type: String },
  },
  { timestamps: true }
);

// 🔒 Middleware: hash password before saving
baseUserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// ✅ Methods: password check
baseUserSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

// ✅ Methods: JWT tokens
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

export default baseUserSchema;
