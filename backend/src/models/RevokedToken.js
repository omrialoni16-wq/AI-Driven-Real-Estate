import mongoose from "mongoose";

// One document per session token ended by logout, keyed by the token's jti.
// requireAuth rejects these tokens; MongoDB deletes the document once the
// token would have expired anyway.
const revokedTokenSchema = new mongoose.Schema({
  _id: { type: String },
  expiresAt: { type: Date, required: true },
});

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("RevokedToken", revokedTokenSchema, "revoked_tokens");
