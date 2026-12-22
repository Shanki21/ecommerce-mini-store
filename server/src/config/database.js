import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI, {
    dbName: "ecommerce_store",
    serverSelectionTimeoutMS: 10000
  });

  console.log("MongoDB connected");
}