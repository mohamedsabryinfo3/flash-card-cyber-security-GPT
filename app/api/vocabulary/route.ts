import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase } from "@/lib/db";
import { isAdminRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  try {
    const db = await ensureDatabase();
    const params = request.nextUrl.searchParams;
    const requestedPage = Number(params.get("page") || 0);
    const requestedSize = Number(params.get("pageSize") || 24);
    const page = Number.isFinite(requestedPage) ? Math.max(0, Math.floor(requestedPage)) : 0;
    const pageSize = Number.isFinite(requestedSize) ? Math.min(1000, Math.max(1, Math.floor(requestedSize))) : 24;
    const query = (params.get("q") || "").trim().slice(0, 120);
    const category = (params.get("category") || "").trim().slice(0, 100);
    const onlyFavorites = params.get("onlyFavorites") === "1";
    const ids = (params.get("ids") || "").split(",").filter((id) => uuidPattern.test(id)).slice(0, 500);

    if (onlyFavorites && ids.length === 0) {
      const categories = await db.unsafe("SELECT DISTINCT category AS name FROM vocabulary ORDER BY category ASC");
      const allCategories = await db.unsafe(
        "SELECT name FROM (SELECT name FROM categories UNION SELECT DISTINCT category AS name FROM vocabulary) available ORDER BY name ASC"
      );
      return NextResponse.json({
        items: [], total: 0,
        categories: categories.map((row) => row.name),
        allCategories: allCategories.map((row) => row.name),
      });
    }

    const clauses: string[] = [];
    const values: unknown[] = [];
    if (query) {
      values.push("%" + query.replace(/[\\%_]/g, "\\$&") + "%");
      clauses.push("(term ILIKE $" + values.length + " OR translation ILIKE $" + values.length + ")");
    }
    if (category) {
      values.push(category);
      clauses.push("category = $" + values.length);
    }
    if (onlyFavorites) {
      values.push(ids);
      clauses.push("id = ANY($" + values.length + "::uuid[])");
    }

    const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
    const countRows = await db.unsafe("SELECT COUNT(*)::int AS count FROM vocabulary" + where, values as any[]);
    const rows = await db.unsafe(
      "SELECT id, term, translation, category, note, example, created_at FROM vocabulary" +
      where + " ORDER BY created_at DESC, term ASC LIMIT $" + (values.length + 1) +
      " OFFSET $" + (values.length + 2),
      [...values, pageSize, page * pageSize] as any[]
    );
    const categories = await db.unsafe("SELECT DISTINCT category AS name FROM vocabulary ORDER BY category ASC");
    const allCategories = await db.unsafe(
      "SELECT name FROM (SELECT name FROM categories UNION SELECT DISTINCT category AS name FROM vocabulary) available ORDER BY name ASC"
    );
    return NextResponse.json({
      items: rows,
      total: Number(countRows[0]?.count || 0),
      categories: categories.map((row) => row.name),
      allCategories: allCategories.map((row) => row.name),
    });
  } catch (error) {
    console.error("GET /api/vocabulary failed", error);
    return NextResponse.json({
      error: "Database connection failed. Check DATABASE_URL in Vercel and the Neon database status."
    }, { status: 503 });
  }
}

type IncomingTerm = {
  term?: string;
  translation?: string;
  category?: string;
  note?: string | null;
  example?: string | null;
};

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  try {
    const body = await request.json() as { items?: IncomingTerm[] } & IncomingTerm;
    const incoming = Array.isArray(body.items) ? body.items : [body];
    if (!incoming.length || incoming.length > 1000) {
      return NextResponse.json({ error: "Send between 1 and 1000 vocabulary terms per request." }, { status: 400 });
    }

    const seen = new Set<string>();
    const clean = incoming.map((item) => ({
      term: String(item.term || "").trim(),
      translation: String(item.translation || "").trim(),
      category: String(item.category || "General").trim() || "General",
      note: item.note ? String(item.note).trim() || null : null,
      example: item.example ? String(item.example).trim() || null : null,
    })).filter((item) => {
      if (!item.term || !item.translation) return false;
      const key = item.term.toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (!clean.length) return NextResponse.json({ error: "No valid vocabulary terms were supplied." }, { status: 400 });
    const db = await ensureDatabase();

    const inserted = await db.begin(async (tx) => {
      const categoryNames = [...new Set(clean.map((item) => item.category))];
      for (const name of categoryNames) {
        await tx.unsafe("INSERT INTO categories(name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
      }
      let totalInserted = 0;
      for (let start = 0; start < clean.length; start += 200) {
        const batch = clean.slice(start, start + 200);
        const values: unknown[] = [];
        const placeholders = batch.map((item, index) => {
          const base = index * 5;
          values.push(item.term, item.translation, item.category, item.note, item.example);
          return "($" + (base + 1) + ", $" + (base + 2) + ", $" + (base + 3) + ", $" + (base + 4) + ", $" + (base + 5) + ")";
        }).join(", ");
        const result = await tx.unsafe(
          "INSERT INTO vocabulary(term, translation, category, note, example) VALUES " +
          placeholders + " ON CONFLICT (term_key) DO NOTHING RETURNING id",
          values as any[]
        );
        totalInserted += result.length;
      }
      return totalInserted;
    });

    return NextResponse.json({ inserted, duplicates: incoming.length - inserted }, { status: 201 });
  } catch (error) {
    console.error("POST /api/vocabulary failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save vocabulary terms." }, { status: 500 });
  }
}
