import mongoose from "mongoose";

const demoChatSchema = new mongoose.Schema({
  _id: { type: String }, // the demoId from the demo JWT
  usedAt: { type: Date, default: Date.now, expires: 60 * 60 },
});

export default mongoose.model("demo_chats", demoChatSchema);
