import mongoose, { Schema } from "mongoose";
import baseUserSchema from "./baseUser.model.js";

// Admin-specific schema
const adminSchema = new Schema({
  permissions: {
    type: [String],
    default: [
      "manage_users",
      "manage_services",
      "manage_bookings",
      "manage_payments",
    ],
  },
  lastLogin: { type: Date },
  adminLevel: {
    type: String,
    enum: ["super_admin", "admin", "moderator"],
    default: "admin",
  },
  managedSections: {
    type: [String],
    default: ["users", "providers", "services", "bookings"],
  },
});

// Extend with base schema
adminSchema.add(baseUserSchema);

export const Admin = mongoose.model("Admin", adminSchema);
