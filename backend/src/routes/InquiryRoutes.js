import express from "express";
import rateLimit from "express-rate-limit";
import {
  addInquiry,
  getInquiries,
  setInquiryStatus,
} from "../controllers/InquiryController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { blockDemo } from "../middleware/blockDemo.js";
import { limitFromEnv, MongoRateLimitStore } from "../config/rateLimit.js";

const router = express.Router();

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: limitFromEnv("INQUIRY_RATE_LIMIT_MAX", 5),
  store: new MongoRateLimitStore("inquiry"),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many inquiries. Please try again later." },
});

router.post("/properties/:id/inquiries", inquiryLimiter, addInquiry);
router.get("/inquiries", requireAuth, getInquiries);
router.patch("/inquiries/:id", requireAuth, blockDemo, setInquiryStatus);

export default router;
