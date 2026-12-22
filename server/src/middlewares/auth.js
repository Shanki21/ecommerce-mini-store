import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.split(" ");

  if (!token || token.length !== 2 || token[0].toLowerCase() !== "bearer") {
    throw new AppError("Authentication required", 401);
  }

  let payload;

  try {
    // Verify signature, expiry, and expected algorithm.
    payload = jwt.verify(token[1], env.JWT_SECRET, {
      algorithms: ["HS256"]
    });
  } catch {
    throw new AppError("Invalid or expired access token", 401);
  }

  // Load fresh account state, so deactivated accounts cannot use old tokens.
  const user = await User.findById(payload.sub);

  if (!user || !user.isActive) {
    throw new AppError("Account unavailable", 401);
  }

  req.user = user;
  next();
}

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    throw new AppError("Admin access required", 403);
  }

  next();
};