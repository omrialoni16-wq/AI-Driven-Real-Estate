import "dotenv/config";
import "./src/config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import connectDB from "./src/config/db.js";
import "./src/config/authDb.js";
import propertyRoutes from "./src/routes/PropertyRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import inquiryRoutes from "./src/routes/InquiryRoutes.js";

const app = express();

if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  const hops = Number(process.env.TRUST_PROXY_HOPS?.trim());
  app.set("trust proxy", Number.isInteger(hops) && hops > 0 ? hops : 1);
}

const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.CORS_EXTRA_ORIGINS
    ? process.env.CORS_EXTRA_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
    : []),
];

app.use(helmet());
app.use(
  cors((req, callback) => {
    const origin = req.header("Origin");
    const ownHost = req.get("x-forwarded-host") ?? req.get("host");
    const sameOrigin = URL.canParse(origin ?? "") && new URL(origin).host === ownHost;
    if (!origin || sameOrigin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, { origin: true, credentials: true });
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  }),
);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

connectDB();

app.use('/api',authRoutes);
app.use('/api',propertyRoutes);
app.use('/api',inquiryRoutes);

// On Vercel, api/index.js imports the app and Vercel runs it as a function;
// locally (and in the API tests) it listens on a port as before.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export default app;
