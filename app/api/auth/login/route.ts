import { NextRequest, NextResponse } from "next/server";
import { constantTimeEqual, createAdminSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    return NextResponse.json({ error: "Admin login is not configured. Add ADMIN_EMAIL and ADMIN_PASSWORD in Vercel." }, { status: 503 });
  }

  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!constantTimeEqual(email, adminEmail.trim().toLowerCase()) || !constantTimeEqual(password, adminPassword)) {
    return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
  }

  try {
    const response = NextResponse.json({ ok: true, email: adminEmail });
    response.cookies.set(SESSION_COOKIE, createAdminSession(adminEmail), sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Admin session is not configured. Add a SESSION_SECRET with at least 32 characters." }, { status: 503 });
  }
}
