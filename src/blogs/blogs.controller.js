import mongoose from "mongoose";
import apiError from "../utility/api-error.js";
import apiResponse from "../utility/api-response.js";
import asyncHandler from "../utility/async-handler.js";
import { saveToLocal } from "../utility/local-storage.js";
import { Blog } from "./schema/blog.model.js";

// Create blog (Admin only)
const createBlog = asyncHandler(async (req, res) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json({
      success: false,
      message:
        "No data received. Check Content-Type header and request format.",
      debug: {
        contentType: req.get("Content-Type"),
        hasBody: !!req.body,
        bodyKeys: req.body ? Object.keys(req.body) : [],
      },
    });
  }

  const { title, body, excerpt } = req.body;
  const adminId = req.admin?._id;

  if (!title) {
    throw new apiError(400, "Title is required");
  }
  if (!body) {
    throw new apiError(400, "Body content is required");
  }

  // Handle image upload
  let imageUrl = "";
  const imageLocalPath = req.file?.path;
  if (imageLocalPath) {
    const imageUpload = await saveToLocal(imageLocalPath);
    if (!imageUpload) {
      throw new apiError(500, "Image upload failed");
    }
    imageUrl = imageUpload.url;
  }

  const blog = await Blog.create({
    title,
    body,
    excerpt,
    image: imageUrl,
    publishedBy: adminId,
  });

  return res
    .status(201)
    .json(new apiResponse(201, blog, "Blog created successfully"));
});

// Update blog (Admin only)
const updateBlog = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { title, body, excerpt } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    throw new apiError(400, "Invalid blog ID format");
  }

  // Prepare update object
  const updateData = {};
  if (title) updateData.title = title;
  if (body) updateData.body = body;
  if (excerpt) updateData.excerpt = excerpt;

  // Handle optional image upload
  const imageLocalPath = req.file?.path;
  if (imageLocalPath) {
    const imageUpload = await saveToLocal(imageLocalPath);
    if (!imageUpload) {
      throw new apiError(500, "Image upload failed");
    }
    updateData.image = imageUpload.url;
  }

  const updatedBlog = await Blog.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true, runValidators: true }
  ).populate("publishedBy", "fullname email");

  if (!updatedBlog) {
    throw new apiError(404, "Blog not found");
  }

  return res
    .status(200)
    .json(new apiResponse(200, updatedBlog, "Blog updated successfully"));
});

// Delete blog (Admin only)
const deleteBlog = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const blog = await Blog.findByIdAndDelete(id);
  if (!blog) {
    throw new apiError(404, "Blog not found");
  }

  return res
    .status(200)
    .json(new apiResponse(200, {}, "Blog deleted successfully"));
});

// Get all blogs (Admin gets all, Public gets all published blogs)
const getAllBlogs = asyncHandler(async (req, res) => {
  const blogs = await Blog.find({})
    .populate("publishedBy", "fullname email",)
    .sort({ publishedDate: -1 });

  return res
    .status(200)
    .json(new apiResponse(200, blogs, "Blogs retrieved successfully"));
});

// Get blog by ID (Anyone can access)
const getBlog = asyncHandler(async (req, res) => {
  const { identifier } = req.params; // Can be a blog ID or a slug

  // Determine if the identifier is a slug or an ObjectId
  const query = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: identifier };

  const blog = await Blog.findOne(query).populate(
    "publishedBy",
    "fullname email"
  );

  if (!blog) {
    throw new apiError(404, "Blog not found");
  }

  return res
    .status(200)
    .json(new apiResponse(200, blog, "Blog retrieved successfully"));
});

export { createBlog, deleteBlog, getAllBlogs, getBlog, updateBlog };
