import mongoose from "mongoose";

// Reusable structure for the customer's shipping address.
const addressSchema = new mongoose.Schema({
  line1: String,
  city: String,
  state: String,
  postalCode: String,
  country: String
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },

  // Store the password hash, never the plaintext password.
  passwordHash: {
    type: String,
    required: true,
    select: false
  },

  // New registrations become customers, not admins.
  role: {
    type: String,
    enum: ["customer", "admin"],
    default: "customer"
  },

  address: addressSchema,

  isActive: {
    type: Boolean,
    default: true
  },

  // Store a hash of the refresh token, not the token itself.
  refreshTokenHash: {
    type: String,
    select: false,
    index: true,
    default: null
  },

  refreshTokenExpiresAt: {
    type: Date,
    select: false,
    default: null
  }
}, { timestamps: true });

// Convert the schema into a model backed by MongoDB.
export default mongoose.model("User", userSchema);