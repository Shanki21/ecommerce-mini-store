import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { env } from "../config/env.js";

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

// Explicitly choose fields that are safe to return.
export function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    address: user.address
  };
}

function signAccessToken(user) {
  // Access tokens expire quickly to limit the damage if stolen.
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: "15m", algorithm: "HS256" }
  );
}

function hashToken(token) {
  // Refresh tokens are high-entropy random values.
  return createHash("sha256").update(token).digest("hex");
}

function newRefreshToken() {
  return randomBytes(32).toString("hex");
}

function sessionResponse(user, refreshToken) {
  return {
    user: publicUser(user),
    accessToken: signAccessToken(user),
    refreshToken
  };
}

async function createSession(user) {
  const token = newRefreshToken();

  // Keep only the token hash in the database.
  await User.updateOne(
    { _id: user._id },
    {
      refreshTokenHash: hashToken(token),
      refreshTokenExpiresAt: new Date(Date.now() + SEVEN_DAYS)
    }
  );

  return sessionResponse(user, token);
}

export async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw new AppError("Email already registered", 409);
  }

  // Hash passwords using bcrypt cost 12.
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({ name, email, passwordHash });

  return createSession(user);
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isActive) {
    throw new AppError("Account is inactive", 403);
  }

  return createSession(user);
}

export async function refresh(oldToken) {
  if (!oldToken) throw new AppError("Refresh token required", 401);

  const token = newRefreshToken();

  // Atomically replace only a valid, unexpired refresh token.
  // Two simultaneous refreshes using the same token cannot both win.
  const user = await User.findOneAndUpdate(
    {
      refreshTokenHash: hashToken(oldToken),
      refreshTokenExpiresAt: { $gt: new Date() },
      isActive: true
    },
    {
      refreshTokenHash: hashToken(token),
      refreshTokenExpiresAt: new Date(Date.now() + SEVEN_DAYS)
    },
    { new: true }
  );

  if (!user) throw new AppError("Invalid refresh token", 401);

  return sessionResponse(user, token);
}

export async function logout(token) {
  if (!token) return;

  // Revoking the refresh token prevents creation of new access tokens.
  await User.updateOne(
    { refreshTokenHash: hashToken(token) },
    { refreshTokenHash: null, refreshTokenExpiresAt: null }
  );
}