import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  description: { type: String, required: true },

  // Price is stored in integer cents. Example: $49.99 = 4999.
  price: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger
  },

  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    required: true
  },

  images: {
    type: [String],
    default: [],
    validate: value => value.length <= 4
  },

  stock: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger
  },

  sku: { type: String, required: true, unique: true },
  avgRating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },

  // Keep products available to historical orders after removal.
  isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

// Search by product name and description.
schema.index({ name: "text", description: "text" });

// Optimize queries filtering by category and price.
schema.index({ category: 1, price: 1 });

export default mongoose.model("Product", schema);