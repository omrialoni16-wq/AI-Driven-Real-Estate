import express from "express";
import { addInquiry, getInquiries, setInquiryStatus } from "../controllers/inquiryController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { blockDemo } from "../middleware/blockDemo.js";
import { createLimiter } from "../config/rateLimit.js";

const router = express.Router();

const inquiryLimiter = createLimiter({
  name: "inquiry",
  windowMinutes: 15,
  envVar: "INQUIRY_RATE_LIMIT_MAX",
  defaultLimit: 5,
  message: "Too many inquiries. Please try again later.",
});

router.post("/properties/:id/inquiries", inquiryLimiter, addInquiry);
router.get("/inquiries", requireAuth, getInquiries);
router.patch("/inquiries/:id", requireAuth, blockDemo, setInquiryStatus);

export default router;
