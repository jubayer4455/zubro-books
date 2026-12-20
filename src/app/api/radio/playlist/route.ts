import { NextRequest, NextResponse } from "next/server";
import { BOOK_LIST_COLUMNS, getSupabaseClient } from "@/lib/supabase";

export const revalidate = 60;

export async function GET(req: NextRequest) {
  try {
    const genre = (req.nextUrl.searchParams.get("genre") || "all").toLowerCase();
    const supabase = getSupabaseClient();

    let query = supabase
      .from("zubro_books")
      .select(BOOK_LIST_COLUMNS)
      .eq("is_published", true)
      .eq("is_archived", false)
      .order("published_at", { ascending: false })
      .limit(50);

    if (genre === "series") {
      query = query.or("is_series.eq.true,category.eq.series");
    } else if (genre === "masterpiece") {
      query = query.in("category", ["masterpiece", "love", "thriller", "mystery"]);
    } else if (["horror", "love", "thriller"].includes(genre)) {
      query = query.eq("category", genre);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message, items: [] },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { ok: true, genre, items: data || [] },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Playlist load failed", items: [] },
      { status: 500 }
    );
  }
}
