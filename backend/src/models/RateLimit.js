import mongoose from "mongoose";

const rateLimitSchema = new mongoose.Schema({
  _id: { type: String },
  hits: { type: Number, required: true },
  resetAt: { type: Date, required: true },
});

// MongoDB deletes the document once its window has ended.
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("RateLimit", rateLimitSchema, "rate_limits");
