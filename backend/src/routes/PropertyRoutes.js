import express from "express";
import rateLimit from "express-rate-limit";
import {
  addProperty,
  getAllProperties,
  removeProperty,
  updateProperty,
  getPropertiesByFilter,
  getPropertyLocation
} from "../controllers/PropertyController.js";

import { handleChat } from "../controllers/chatController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { blockDemo } from "../middleware/blockDemo.js";
import { limitFromEnv, MongoRateLimitStore } from "../config/rateLimit.js";

const router = express.Router();

const demoChatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: limitFromEnv("DEMO_CHAT_RATE_LIMIT_MAX", 5),
  store: new MongoRateLimitStore("demo-chat"),
  skip: (req) => !req.user?.isDemo,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "DEMO_CHAT_LIMIT", message: "Too many demo chat messages. Please try again later." },
});

const adminChatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: limitFromEnv("ADMIN_CHAT_RATE_LIMIT_MAX", 60),
  store: new MongoRateLimitStore("admin-chat"),
  skip: (req) => !!req.user?.isDemo,
  keyGenerator: (req) => String(req.user.userId),
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "ADMIN_CHAT_LIMIT", message: "Too many chat messages. Please try again later." },
});

const locationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: limitFromEnv("LOCATION_RATE_LIMIT_MAX", 3),
  store: new MongoRateLimitStore("location"),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many map lookups. Please try again later." },
});

const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: limitFromEnv("SEARCH_RATE_LIMIT_MAX", 30),
  store: new MongoRateLimitStore("search"),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many searches. Please try again later." },
});

router.get("/properties", getAllProperties);
router.post("/properties", requireAuth, blockDemo, addProperty);
router.delete("/properties/:id", requireAuth, blockDemo, removeProperty);
router.put("/properties/:id", requireAuth, blockDemo, updateProperty);
router.post("/chat", requireAuth, demoChatLimiter, adminChatLimiter, handleChat);
router.get("/search", searchLimiter, getPropertiesByFilter);
router.get("/properties/:id/location", locationLimiter, getPropertyLocation);

export default router;
