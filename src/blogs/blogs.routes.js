import { Router } from "express";
import { verifyAdminJWT } from "../middlewares/adminAuth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";
import {
  createBlog,
  deleteBlog,
  getAllBlogs,
  getBlog,
  updateBlog,
} from "./blogs.controller.js";

const router = Router();

// =======================================================
// Public Routes (Anyone can access)
// =======================================================
router.route("/").get(getAllBlogs);
router.route("/:identifier").get(getBlog); // :identifier can be a slug or an ID

// =======================================================
// Admin Routes (Require admin authentication)
// =======================================================
router.route("/").post(verifyAdminJWT, upload.single("image"), createBlog);
router.route("/:id").patch(verifyAdminJWT, upload.single("image"), updateBlog);
router.route("/:id").delete(verifyAdminJWT, deleteBlog);

export default router;
