import mongoose, { Schema } from "mongoose";
import baseUserSchema from "./baseUser.model.js";

// User-specific schema
const userSchema = new Schema({
  wallet: { type: Number, default: 0 },
  bookings: [{ type: Schema.Types.ObjectId, ref: "Booking" }],
});

// Extend with base schema
userSchema.add(baseUserSchema);

export const User = mongoose.model("User", userSchema);
