import { Router } from "express";
import {
  requireAnyPermission,
  verifyAdminJWT,
} from "../middlewares/adminAuth.middleware.js";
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
// Admin Routes (Require admin authentication + blog permissions)
// =======================================================
router
  .route("/")
  .post(
    verifyAdminJWT,
    requireAnyPermission("manage_blogs"),
    upload.single("image"),
    createBlog
  );
router
  .route("/:id")
  .patch(
    verifyAdminJWT,
    requireAnyPermission("manage_blogs"),
    upload.single("image"),
    updateBlog
  );
router
  .route("/:id")
  .delete(verifyAdminJWT, requireAnyPermission("manage_blogs"), deleteBlog);

export default router;
