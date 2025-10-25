import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose, { Schema } from "mongoose";

// Simplified Admin schema with only essential fields
const adminSchema = new Schema(
  {
    fullname: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: function (v) {
          return /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(v);
        },
        message: "Please enter a valid email address",
      },
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    profileImage: {
      type: String,
      default: "", // Local image URL or empty string
    },
    contactNumber: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator: function (v) {
          // Allow empty value (optional field)
          if (!v) return true;
          // French mobile number validation (same as baseUser)
          const frenchMobileRegex =
            /^(?:\+33[\s\-]?[67]|0[67])(?:[\s\-]?\d{2}){4}$/;
          return frenchMobileRegex.test(v);
        },
        message:
          "Contact number must be a valid French mobile number (06/07 or +33 6/7 format)",
      },
    },
    permissions: {
      type: [String],
      default: [], // Will be auto-set based on adminLevel
    },
    lastLogin: {
      type: Date,
    },
    adminLevel: {
      type: String,
      enum: ["super_admin", "admin", "moderator"],
      default: "admin",
    },
    managedSections: {
      type: [String],
      default: [], // Will be auto-set based on adminLevel
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    refreshToken: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// 🔒 Middleware: hash password before saving
adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// 🎯 Middleware: Auto-assign permissions and sections based on admin level
adminSchema.pre("save", function (next) {
  if (this.isModified("adminLevel") || this.isNew) {
    this.setPermissionsByLevel();
  }
  next();
});

// 🎯 Instance method: Set permissions and managed sections based on admin level
adminSchema.methods.setPermissionsByLevel = function () {
  switch (this.adminLevel) {
    case "super_admin":
      // Super Admin: Full access to everything
      this.permissions = [
        "manage_users",
        "manage_services",
        "manage_bookings",
        "manage_categories",
        "manage_payments",
        "manage_blogs",
        "manage_legaldocs",
        "manage_settings",
        "manage_admins",
        "view_admins",
        "view_analytics",
        "create_admin",
        "delete_admin",
        "manage_payments",
        "view_payments",
      ];
      this.managedSections = [
        "users",
        "providers",
        "services",
        "bookings",
        "categories",
        "blogs",
        "legaldocs",
        "admins",
        "settings",
        "analytics",
        "payments",
      ];
      break;

    case "admin":
      // Admin: Everything except admin management (cannot manage other admins)
      this.permissions = [
        "manage_users",
        "manage_services",
        "manage_bookings",
        "manage_categories",
        "manage_payments",
        "manage_blogs",
        "manage_legaldocs",
        "manage_settings",
        "view_admins",
        "view_analytics",
        "manage_payments",
        "view_payments",
      ];
      this.managedSections = [
        "users",
        "providers",
        "services",
        "bookings",
        "categories",
        "blogs",
        "legaldocs",
        "settings",
        "analytics",
        "payments",
      ];
      break;

    case "moderator":
      // Moderator: View-only for most things, full access to blogs and legal docs
      this.permissions = [
        "view_users",
        "view_providers",
        "view_services",
        "view_bookings",
        "view_categories",
        "view_payments",
        "manage_blogs", // Full blog access
        "manage_legaldocs", // Full legal docs access
        "view_settings",
        "view_analytics",
      ];
      this.managedSections = [
        "users",
        "providers",
        "services",
        "bookings",
        "categories",
        "blogs", // Full access
        "legaldocs", // Full access
        "settings",
        "analytics",
        "payments",
      ];
      break;

    default:
      // Default to moderator permissions
      this.adminLevel = "moderator";
      this.setPermissionsByLevel();
  }
};

// 🔍 Instance method: check if password is correct
adminSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

// 🔑 Instance method: generate access token
adminSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      email: this.email,
      fullname: this.fullname,
      role: "admin",
      adminLevel: this.adminLevel,
      permissions: this.permissions,
    },
    process.env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "1d",
    }
  );
};

// 🔄 Instance method: generate refresh token
adminSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      role: "admin",
    },
    process.env.REFRESH_TOKEN_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "10d",
    }
  );
};

// Index for faster queries
// Note: email index is already created by unique: true
adminSchema.index({ isActive: 1 });

export const Admin = mongoose.model("Admin", adminSchema);
