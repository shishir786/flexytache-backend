import express from "express";
import { handleContact } from "./contact.controller.js";

const router = express.Router();

// POST /api/v1/contact
router.post("/", handleContact);

export default router;
