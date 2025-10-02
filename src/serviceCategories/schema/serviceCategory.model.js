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
    icon: {
      type: String, // Cloudinary URL for category icon image
      required: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries on sortOrder
serviceCategorySchema.index({ sortOrder: 1 });

// Pre-save middleware to generate slug
serviceCategorySchema.pre("save", function (next) {
  if (this.isModified("name") || !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }
  next();
});

// Static method to get all categories ordered by sortOrder
serviceCategorySchema.statics.getAllCategories = function () {
  return this.find({}).sort({ sortOrder: 1, name: 1 });
};

export const ServiceCategory = mongoose.model(
  "ServiceCategory",
  serviceCategorySchema
);
