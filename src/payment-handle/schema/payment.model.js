// payment.model.js

import mongoose, { Schema, model } from "mongoose";
import { payment_method, payment_status } from "../payment-handle.constant.js";

const TPaymentGateWaySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: [true, "userId is required"],
      index: true,
    },

    price: {
      type: Number,
      required: [true, "price is required"],
    },
    description: {
      type: String,
    },
    currency: {
      type: String,
    },
    sessionId: {
      type: String,
      unique: true,
    },
    userType: {
      type: String,
      enum: ["User", "Provider"],
      default: "User",
      index: true,
    },
    paymentmethod: {
      type: String,
      enum: {
        values: [payment_method.card],
        message: "{VALUE} is not a valid provider",
      },
      default: payment_method.card,
    },
    payment_status: {
      type: String,
      index: true,
      enum: {
        values: [payment_status.unpaid, payment_status.paid],
        message: "{VALUE} is not a valid provider",
      },
      default: payment_status.unpaid,
    },
    payable_name: {
      type: String,
    },
    payable_email: {
      type: String,
    },
    payment_intent: {
      type: String,
    },
    stripeCustomerId: {
      type: String,
      sparse: true, // Allows null values without unique constraint issues
      index: true,
    },
    stripePaymentIntentId: {
      type: String,
      sparse: true, // Allows null values without unique constraint issues
      index: true,
    },
    country: {
      type: String,
    },
    isDelete: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
    },
  }
);

// Middleware
TPaymentGateWaySchema.pre("find", function (next) {
  this.find({ isDelete: { $ne: true } });
  next();
});

TPaymentGateWaySchema.pre("aggregate", function (next) {
  this.pipeline().unshift({ $match: { isDelete: { $ne: true } } });
  next();
});

TPaymentGateWaySchema.pre("findOne", function (next) {
  this.findOne({ isDelete: { $ne: true } });
  next();
});

// Static method
TPaymentGateWaySchema.statics.isPaymentGateWayExistByCustomId = async function (
  id
) {
  return this.findOne({ _id: id });
};

const paymentgateways = model("paymentgateways", TPaymentGateWaySchema);

export default paymentgateways;
