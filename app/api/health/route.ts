import { NextResponse } from "next/server";
import { ensureDatabase } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await ensureDatabase();
    const rows = await db.unsafe("SELECT COUNT(*)::int AS count FROM vocabulary");
    return NextResponse.json({
      status: "ok",
      database: "connected",
      vocabularyCount: Number(rows[0]?.count || 0),
    });
  } catch (error) {
    console.error("GET /api/health failed", error);
    return NextResponse.json({
      status: "error",
      database: "disconnected",
      message: "Check DATABASE_URL and the Neon database.",
    }, { status: 503 });
  }
}
