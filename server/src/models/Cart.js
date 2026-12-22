import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true
  },
  quantity: {
    type: Number,
    min: 1,
    required: true,
    validate: Number.isInteger
  }
}, { _id: false });

const schema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true
  },
  items: { type: [itemSchema], default: [] },
  lastMergeId: { type: String, default: null }
}, {
  timestamps: true,

  // Prevent conflicting cart saves from silently overwriting each other.
  optimisticConcurrency: true
});

export default mongoose.model("Cart", schema);