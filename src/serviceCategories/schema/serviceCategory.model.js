import mongoose from "mongoose";

const { Schema } = mongoose;

const serviceCategorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      maxlength: 500,
    },
    icon: {
      type: String, // URL to category icon
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
// Note: slug index is already created by unique: true
serviceCategorySchema.index({ isActive: 1, sortOrder: 1 });

// Pre-save middleware to generate slug
serviceCategorySchema.pre("save", function (next) {
  if (this.isModified("name")) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }
  next();
});

// Static method to get active categories
serviceCategorySchema.statics.getActiveCategories = function () {
  return this.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
};

export const ServiceCategory = mongoose.model(
  "ServiceCategory",
  serviceCategorySchema
);
