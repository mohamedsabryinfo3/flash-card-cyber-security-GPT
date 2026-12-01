import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "cyber_vocab_session";
const SESSION_SECONDS = 60 * 60 * 12;

function signingSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", signingSecret()).update(value).digest("base64url");
}

export function constantTimeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createAdminSession(email: string) {
  const payload = Buffer.from(JSON.stringify({
    email,
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  })).toString("base64url");
  return payload + "." + sign(payload);
}

export function verifyAdminSession(token?: string | null) {
  if (!token || !process.env.ADMIN_EMAIL) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  try {
    if (!constantTimeEqual(parts[1], sign(parts[0]))) return null;
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as { email?: string; exp?: number };
    if (
      payload.email !== process.env.ADMIN_EMAIL ||
      !payload.exp ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) return null;
    return { email: payload.email };
  } catch {
    return null;
  }
}

export function isAdminRequest(request: NextRequest) {
  return Boolean(verifyAdminSession(request.cookies.get(SESSION_COOKIE)?.value));
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}
