import express from "express";
import { demoLogin, login, logout, me, register } from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { blockDemo } from "../middleware/blockDemo.js";
import { createLimiter } from "../config/rateLimit.js";

const router = express.Router();

const authLimiter = createLimiter({
  name: "auth",
  windowMinutes: 15,
  envVar: "AUTH_RATE_LIMIT_MAX",
  defaultLimit: 10,
  message: "Too many attempts. Please try again later.",
});

// Separate from authLimiter, so visitors trying the demo don't use up the real
// admins' login attempts.
const demoLimiter = createLimiter({
  name: "demo-login",
  windowMinutes: 15,
  envVar: "DEMO_RATE_LIMIT_MAX",
  defaultLimit: 20,
  message: "Too many demo logins. Please try again later.",
});

router.post("/auth/login", authLimiter, login);
router.post("/auth/logout", logout);
router.get("/auth/me", requireAuth, me);
router.post("/auth/register", requireAuth, blockDemo, authLimiter, register);

// DEMO_ENABLED=false removes the route, so it answers 404 like any unknown path.
if (process.env.DEMO_ENABLED?.trim() !== "false") {
  router.post("/auth/demo", demoLimiter, demoLogin);
}

export default router;
