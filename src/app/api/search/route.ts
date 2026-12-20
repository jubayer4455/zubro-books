import { NextRequest, NextResponse } from "next/server";
import { BOOK_LIST_COLUMNS, getSupabaseClient } from "@/lib/supabase";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 80);
  if (!q) {
    return NextResponse.json({ ok: true, items: [] });
  }

  const safePattern = q.replace(/[%_,()]/g, " ").trim();
  if (!safePattern) {
    return NextResponse.json({ ok: true, items: [] });
  }

  const supabase = getSupabaseClient();
  const { data } = await supabase
    .from("zubro_books")
    .select(BOOK_LIST_COLUMNS)
    .eq("is_published", true)
    .eq("is_archived", false)
    .or(
      `title.ilike.%${safePattern}%,subtitle.ilike.%${safePattern}%,excerpt.ilike.%${safePattern}%,content.ilike.%${safePattern}%`
    )
    .order("published_at", { ascending: false })
    .limit(30);

  return NextResponse.json(
    { ok: true, items: data || [] },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
