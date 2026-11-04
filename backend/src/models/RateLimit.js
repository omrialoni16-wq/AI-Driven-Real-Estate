import mongoose from "mongoose";

// One document per rate-limit key (a limiter's prefix plus the client's key,
// usually its IP). Kept in the database because on Vercel each function
// instance has its own memory, and a fresh instance would start every count at 0.
const rateLimitSchema = new mongoose.Schema({
  _id: { type: String },
  hits: { type: Number, required: true },
  resetAt: { type: Date, required: true },
});

// MongoDB deletes the document once its window has ended.
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("rate_limits", rateLimitSchema);
