import mongoose, { Schema } from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import baseUserSchema from "./baseUser.model.js";

// User-specific schema
const userSchema = new Schema({
  points: { type: Number, default: 0, min: 0 }, // Points balance (renamed from wallet)
  bookings: [{ type: Schema.Types.ObjectId, ref: "Booking" }],
  location: {
    address: { type: String },
    city: { type: String },
    state: { type: String },
    zipCode: { type: String },
  },
});

// Instance methods for points management
userSchema.methods.hasEnoughPoints = function (requiredPoints) {
  return this.points >= requiredPoints;
};

userSchema.methods.deductPoints = function (amount) {
  if (this.points < amount) {
    throw new Error("Insufficient points");
  }
  this.points -= amount;
  return this.save();
};

userSchema.methods.addPoints = function (amount) {
  this.points += amount;
  return this.save();
};

// Extend with base schema
userSchema.add(baseUserSchema);

// Add pagination plugin
userSchema.plugin(mongoosePaginate);

export const User = mongoose.model("User", userSchema);
