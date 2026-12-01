import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase } from "@/lib/db";
import { isAdminRequest } from "@/lib/auth";

export const runtime = "nodejs";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Invalid vocabulary ID." }, { status: 400 });
  try {
    const body = await request.json() as { term?: string; translation?: string; category?: string; note?: string | null; example?: string | null };
    const term = String(body.term || "").trim();
    const translation = String(body.translation || "").trim();
    const category = String(body.category || "General").trim() || "General";
    if (!term || !translation) return NextResponse.json({ error: "English term and Arabic translation are required." }, { status: 400 });
    const db = await ensureDatabase();
    await db.unsafe("INSERT INTO categories(name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [category]);
    const rows = await db.unsafe(
      "UPDATE vocabulary SET term = $1, translation = $2, category = $3, note = $4, example = $5, updated_at = now() WHERE id = $6 RETURNING id",
      [term, translation, category, body.note ? String(body.note).trim() || null : null,
       body.example ? String(body.example).trim() || null : null, id]
    );
    if (!rows.length) return NextResponse.json({ error: "Vocabulary term was not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/vocabulary/[id] failed", error);
    return NextResponse.json({ error: "Could not update the term. The English term may already exist." }, { status: 409 });
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Invalid vocabulary ID." }, { status: 400 });
  try {
    const db = await ensureDatabase();
    const rows = await db.unsafe("DELETE FROM vocabulary WHERE id = $1 RETURNING id", [id]);
    if (!rows.length) return NextResponse.json({ error: "Vocabulary term was not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/vocabulary/[id] failed", error);
    return NextResponse.json({ error: "Could not delete the term." }, { status: 500 });
  }
}
