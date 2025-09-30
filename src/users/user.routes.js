import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { currentUser, deleteUser, updateUser } from "./user.controller.js";

const router = Router();

// secured routes - only user profile management
router.route("/current-user").get(verifyJWT, currentUser);
router.route("/update-user").put(verifyJWT, updateUser);
router.route("/delete-user").delete(verifyJWT, deleteUser);

export default router;
