import mongoose, { Schema } from "mongoose";

const blogSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    slug: {
      type: String,
      required: false, // Will be auto-generated
      unique: true,
      lowercase: true,
      trim: true,
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: 300, // A reasonable limit for a summary
    },
    body: {
      type: String,
      required: true,
    },
    image: {
      type: String, // URL to the image
      default: "",
    },

    publishedBy: {
      // The user who created the blog post
      type: Schema.Types.ObjectId,
      ref: "Admin", // Admin who published the blog
      required: false, // Will be set by controller
    },
    publishedDate: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save middleware to generate slug and set publishedDate
blogSchema.pre("save", function (next) {
  // Set the publishedDate only when the document is new
  if (this.isNew) {
    this.publishedDate = new Date();
  }

  // Pre-save middleware to generate slug and set publishedDate
  // Generate slug from title if it's new or title has changed
  if (this.isModified("title") || !this.slug) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }

  next();
});

export const Blog = mongoose.model("Blog", blogSchema);
