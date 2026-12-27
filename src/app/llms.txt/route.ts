import { NextResponse } from "next/server";
import { BOOK_LIST_COLUMNS, getSupabaseClient, ZubroBook } from "@/lib/supabase";
import { CATEGORY_SEO, SITE_URL } from "@/lib/seo";

export const revalidate = 300;

export async function GET() {
  const supabase = getSupabaseClient();
  const { data } = await supabase
    .from("zubro_books")
    .select(BOOK_LIST_COLUMNS)
    .eq("is_published", true)
    .eq("is_archived", false)
    .order("published_at", { ascending: false })
    .limit(50);

  const books = (data || []) as ZubroBook[];

  const lines = [
    "# ZUBRO — না বলা কথা ও জীবনের গল্প",
    "",
    "> ZUBRO is an ad-free Bengali digital bookstore and multi-character Night Story Audio Radio (রাতের গল্পের রেডিও) based in Bangladesh.",
    "",
    `- Canonical Site: ${SITE_URL}`,
    `- RSS Feed: ${SITE_URL}/feed.xml`,
    `- Sitemap: ${SITE_URL}/sitemap.xml`,
    `- Radio Playlist JSON: ${SITE_URL}/api/radio/playlist?genre=all`,
    `- Full-Text Search API: ${SITE_URL}/api/search?q=<query>`,
    "",
    "## Trust & Editorial Pages",
    `- About ZUBRO: ${SITE_URL}/about`,
    `- Contact: ${SITE_URL}/contact`,
    `- Privacy Policy: ${SITE_URL}/privacy`,
    "",
    "## Categories",
    ...Object.values(CATEGORY_SEO).map(
      (c) => `- [${c.label}](${SITE_URL}/category/${c.slug}): ${c.description}`
    ),
    "",
    `## Published Books (${books.length})`,
    ...books.map(
      (b) =>
        `- [${b.title}](${SITE_URL}/book/${b.slug}) (${b.category_label || b.category}, ${
          b.reading_time_minutes
        } min read) — ${b.excerpt || b.subtitle || ""}`
    ),
    "",
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
