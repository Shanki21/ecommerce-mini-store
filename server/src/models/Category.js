import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // The slug is the readable identifier used in a URL.
  slug: { type: String, required: true, unique: true }
}, { timestamps: true });

export default mongoose.model("Category", schema);