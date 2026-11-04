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

// Each demo login gets one chat message, but anyone can log in to the demo again
// for a fresh one. This caps the Groq calls per IP; real admins skip it.
// Changing IPs gets around it, which is what the hourly and daily caps across
// all visitors in chatController.js are for.
const demoChatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: limitFromEnv("DEMO_CHAT_RATE_LIMIT_MAX", 5),
  store: new MongoRateLimitStore("demo-chat"),
  skip: (req) => !req.user?.isDemo,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: "DEMO_CHAT_LIMIT", message: "Too many demo chat messages. Please try again later." },
});

// Real admins skip the demo limits, so without this a stolen admin cookie could
// call Groq nonstop until the token expires. Keyed by account, not IP.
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

// The map lookup is public and calls Nominatim for any property without saved
// coordinates. Nominatim allows about one request per second and blocks heavy
// users, so this keeps one visitor from walking the whole catalogue.
const locationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: limitFromEnv("LOCATION_RATE_LIMIT_MAX", 3),
  store: new MongoRateLimitStore("location"),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many map lookups. Please try again later." },
});

// Public and returns up to 1000 full listings per request, the heaviest
// response anyone can ask for without logging in. The site itself doesn't call it.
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
