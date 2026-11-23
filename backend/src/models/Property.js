import mongoose from "mongoose";
import { PROPERTY_TYPES } from "../../../shared/constants.js";

const propertySchema = new mongoose.Schema(
  {
    img: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    street: { type: String, required: true },
    city: { type: String, required: true },
    type: { type: String, required: true, enum: PROPERTY_TYPES },
    // Free-text summary from the imported listings, e.g. "דירה, נווה שאנן, חיפה".
    info1: { type: String },
    rooms: { type: Number, required: true, min: 0 },
    floor: { type: Number, required: true, min: -1 },
    size: { type: Number, required: true, min: 0 },
    tags: { type: [String], default: [] },
    description: { type: String },
    lat: { type: Number },
    lng: { type: Number },
  },
  { timestamps: true },
);

// Every listing query sorts newest first.
propertySchema.index({ createdAt: -1 });

export default mongoose.model("Property", propertySchema, "apartments");
