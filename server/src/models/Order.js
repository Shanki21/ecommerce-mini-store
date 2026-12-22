import mongoose from "mongoose";

const itemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true
  },

  // Snapshots: preserve the price and name at purchase time.
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 }
}, { _id: false });

const addressSchema = new mongoose.Schema({
  line1: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
  country: { type: String, required: true }
}, { _id: false });

const schema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  // One checkout key per customer's purchase attempt.
  checkoutKey: { type: String, required: true },

  items: { type: [itemSchema], required: true },
  shippingAddress: { type: addressSchema, required: true },

  subtotal: { type: Number, required: true },
  shipping: { type: Number, required: true },
  total: { type: Number, required: true },
  currency: { type: String, default: "usd" },

  status: {
    type: String,
    enum: ["pending", "paid", "shipped", "delivered", "cancelled"],
    default: "pending"
  },
  cancellationRequested: { type: Boolean, default: false },
  refundId: { type: String, default: null },
  paymentSessionId: { type: String, default: null },
  paymentIntentId: { type: String, default: null },
  paidAt: Date,
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

schema.index({ user: 1, status: 1 });
schema.index({ status: 1, expiresAt: 1 });

// A duplicate checkout request cannot create a second order.
schema.index({ user: 1, checkoutKey: 1 }, { unique: true });

export default mongoose.model("Order", schema);