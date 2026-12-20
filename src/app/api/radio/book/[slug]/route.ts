import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { getRecommendedVoice, splitStoryIntoRadioSegments } from "@/lib/radio";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = getSupabaseClient();

    const { data: book, error } = await supabase
      .from("zubro_books")
      .select(
        "slug, title, subtitle, category, category_label, cover_image_url, reading_time_minutes, is_series, content, published_at"
      )
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("is_archived", false)
      .maybeSingle();

    if (error || !book) {
      return NextResponse.json(
        { ok: false, error: "Book not found" },
        { status: 404 }
      );
    }

    const isSeries = Boolean(book.is_series) || book.category === "series";
    const segments = splitStoryIntoRadioSegments(
      book.content || "",
      book.title || "",
      isSeries
    );

    return NextResponse.json(
      {
        ok: true,
        book: {
          slug: book.slug,
          title: book.title,
          subtitle: book.subtitle,
          category: book.category,
          category_label: book.category_label,
          cover_image_url: book.cover_image_url,
          reading_time_minutes: book.reading_time_minutes,
          recommendedVoice: getRecommendedVoice(book.category),
          totalSegments: segments.length,
        },
        segments,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to prepare radio segments" },
      { status: 500 }
    );
  }
}
