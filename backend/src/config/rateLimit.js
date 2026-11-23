import rateLimit from "express-rate-limit";
import RateLimit from "../models/RateLimit.js";

// Reads a rate-limit maximum from the environment. Blank counts as unset:
// Number("") is 0, and a limit of 0 blocks every request.
export const limitFromEnv = (name, fallback) => {
  const raw = process.env[name]?.trim();
  const parsed = raw ? Number(raw) : NaN;
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

export class MongoRateLimitStore {
  localKeys = false;

  constructor(prefix) {
    this.prefix = prefix;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  id(key) {
    return `${this.prefix}:${key}`;
  }

  async get(key) {
    const doc = await RateLimit.findById(this.id(key)).lean();
    if (!doc || doc.resetAt <= new Date()) return undefined;
    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async increment(key) {
    const now = new Date();
    const windowOpen = { $gt: ["$resetAt", now] };
    const doc = await RateLimit.collection.findOneAndUpdate(
      { _id: this.id(key) },
      [
        {
          $set: {
            hits: { $cond: [windowOpen, { $add: ["$hits", 1] }, 1] },
            resetAt: {
              $cond: [windowOpen, "$resetAt", new Date(now.getTime() + this.windowMs)],
            },
          },
        },
      ],
      { upsert: true, returnDocument: "after" },
    );
    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async decrement(key) {
    await RateLimit.updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    await RateLimit.deleteOne({ _id: this.id(key) });
  }
}

// Every limiter in the app: counted in MongoDB, so all serverless instances
// share the counts. `name` is the store's key prefix and must be unique.
// `envVar` lets the test server raise the limit.
export const createLimiter = ({ name, windowMinutes, envVar, defaultLimit, message, code, ...options }) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: limitFromEnv(envVar, defaultLimit),
    store: new MongoRateLimitStore(name),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message, ...(code && { code }) },
    ...options,
  });
