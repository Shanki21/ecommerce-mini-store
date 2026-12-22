import * as auth from "../services/auth.service.js";
import { env } from "../config/env.js";

const cookieOptions = {
  httpOnly: true, // JavaScript cannot read this cookie.
  secure: env.NODE_ENV === "production", // HTTPS only in production.
  sameSite: "lax",
  path: "/api/auth"
};

function sendSession(res, session, status = 200) {
  res.cookie("refreshToken", session.refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  // Only send the access token in JSON.
  return res.status(status).json({
    success: true,
    user: session.user,
    accessToken: session.accessToken
  });
}

export async function register(req, res) {
  const session = await auth.register(req.validated.body);
  return sendSession(res, session, 201);
}

export async function login(req, res) {
  const session = await auth.login(req.validated.body);
  return sendSession(res, session);
}

export async function refresh(req, res) {
  const token = req.cookies.refreshToken;
  const session = await auth.refresh(typeof token === "string" ? token : "");
  return sendSession(res, session);
}

export async function logout(req, res) {
  const token = req.cookies.refreshToken;
  await auth.logout(typeof token === "string" ? token : "");
  res.clearCookie("refreshToken", cookieOptions);
  res.json({ success: true, message: "Logged out" });
}

export function me(req, res) {
  res.json({ success: true, user: auth.publicUser(req.user) });
}