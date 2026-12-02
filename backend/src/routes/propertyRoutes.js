import express from "express";
import {
  addProperty,
  getProperties,
  getPropertyLocation,
  removeProperty,
  searchProperties,
  updateProperty,
} from "../controllers/propertyController.js";
import { handleChat } from "../controllers/chatController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { blockDemo } from "../middleware/blockDemo.js";
import { createLimiter } from "../config/rateLimit.js";

const router = express.Router();

// Per IP, for the demo admin only. The one-message rule in chatController.js
// is per demo session, and logging out and back in starts a new session, so
// this is what stops one visitor from getting a message per login. A request
// that fails (an error from the model, or a 403/429 that never reached it)
// isn't counted, so after an error the visitor can log in again and retry.
// IP rotation gets around it, which is what the caps across all visitors are for.
const demoChatLimiter = createLimiter({
  name: "demo-chat",
  windowMinutes: 24 * 60,
  envVar: "DEMO_CHAT_RATE_LIMIT_MAX",
  defaultLimit: 1,
  message: "Too many demo chat messages. Please try again later.",
  code: "DEMO_CHAT_LIMIT",
  skip: (req) => !req.user?.isDemo,
  skipFailedRequests: true,
});

// Per account, for real admins: a stolen session can't call the model nonstop.
const adminChatLimiter = createLimiter({
  name: "admin-chat",
  windowMinutes: 60,
  envVar: "ADMIN_CHAT_RATE_LIMIT_MAX",
  defaultLimit: 60,
  message: "Too many chat messages. Please try again later.",
  code: "ADMIN_CHAT_LIMIT",
  skip: (req) => !!req.user?.isDemo,
  keyGenerator: (req) => String(req.user.userId),
});

// Public, and calls Nominatim for properties without saved coordinates.
// Nominatim allows about one request per second.
const locationLimiter = createLimiter({
  name: "location",
  windowMinutes: 15,
  envVar: "LOCATION_RATE_LIMIT_MAX",
  defaultLimit: 3,
  message: "Too many map lookups. Please try again later.",
});

// Public, and returns up to 1000 full listings per request.
const searchLimiter = createLimiter({
  name: "search",
  windowMinutes: 15,
  envVar: "SEARCH_RATE_LIMIT_MAX",
  defaultLimit: 30,
  message: "Too many searches. Please try again later.",
});

router.get("/properties", getProperties);
router.post("/properties", requireAuth, blockDemo, addProperty);
router.put("/properties/:id", requireAuth, blockDemo, updateProperty);
router.delete("/properties/:id", requireAuth, blockDemo, removeProperty);
router.get("/properties/:id/location", locationLimiter, getPropertyLocation);
router.get("/search", searchLimiter, searchProperties);
router.post("/chat", requireAuth, demoChatLimiter, adminChatLimiter, handleChat);

export default router;
