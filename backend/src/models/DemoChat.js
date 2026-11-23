import mongoose from "mongoose";

const demoChatSchema = new mongoose.Schema({
  _id: { type: String }, // the jti of the demo session token
  usedAt: { type: Date, default: Date.now, expires: 60 * 60 },
});

export default mongoose.model("DemoChat", demoChatSchema, "demo_chats");
