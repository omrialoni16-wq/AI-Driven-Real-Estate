import "dotenv/config";
import "./src/config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB from "./src/config/db.js";
import "./src/config/authDb.js";
import propertyRoutes from "./src/routes/propertyRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import inquiryRoutes from "./src/routes/inquiryRoutes.js";
import { errorHandler, notFound } from "./src/middleware/errorHandler.js";

const app = express();

// How many proxies sit in front of the app, so req.ip (and every rate limit)
// is the visitor's IP. On Vercel that's 1, the default.
if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  const hops = Number(process.env.TRUST_PROXY_HOPS?.trim());
  app.set("trust proxy", Number.isInteger(hops) && hops > 0 ? hops : 1);
}

const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.CORS_EXTRA_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? []),
];

// On Vercel the site and the API share one origin, and browsers still send
// Origin on same-origin writes, so the request's own host is always allowed.
// Compared by host only: behind Vercel's proxy the request arrives as http.
const isAllowedOrigin = (req) => {
  const origin = req.header("Origin");
  if (!origin || ALLOWED_ORIGINS.includes(origin)) return true;
  const ownHost = req.get("x-forwarded-host") ?? req.get("host");
  return URL.canParse(origin) && new URL(origin).host === ownHost;
};

app.use(helmet());
// A disallowed origin gets no CORS headers, so the browser blocks the response.
app.use(cors((req, callback) => callback(null, { origin: isAllowedOrigin(req), credentials: true })));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

connectDB();

app.use("/api", authRoutes);
app.use("/api", propertyRoutes);
app.use("/api", inquiryRoutes);
app.use(notFound);
app.use(errorHandler);

// On Vercel, api/index.js imports the app and runs it as a function. Locally
// (and in the API tests) it listens on a port.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export default app;
