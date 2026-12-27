import { NextRequest, NextResponse } from "next/server";
import { BOOK_LIST_COLUMNS, getSupabaseClient, ZubroBook } from "@/lib/supabase";
import { CATEGORY_SEO, SITE_URL } from "@/lib/seo";

export async function GET(req: NextRequest) {
  const rawPath = (req.nextUrl.searchParams.get("path") || "/").trim();
  const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const supabase = getSupabaseClient();

  let title = "ZUBRO — না বলা কথা ও জীবনের গল্প";
  let md = "";

  if (path === "/" || path === "") {
    const { data } = await supabase
      .from("zubro_books")
      .select(BOOK_LIST_COLUMNS)
      .eq("is_published", true)
      .eq("is_archived", false)
      .order("published_at", { ascending: false })
      .limit(40);
    const books = (data || []) as ZubroBook[];
    md = [
      `# ${title}`,
      "",
      "বাংলা মাস্টারপিস গল্প, অতিপ্রাকৃত হরর, প্রেম ও সংসার, রহস্য থ্রিলার ও ধারাবাহিক উপন্যাসের ডিজিটাল বইঘর এবং রাতের গল্পের রেডিও।",
      "",
      `URL: ${SITE_URL}`,
      "",
      "## বিভাগসমূহ",
      ...Object.values(CATEGORY_SEO).map(
        (c) => `- [${c.label}](${SITE_URL}/category/${c.slug}): ${c.description}`
      ),
      "",
      `## প্রকাশিত গ্রন্থতালিকা (${books.length})`,
      ...books.map(
        (b) =>
          `- [${b.title}](${SITE_URL}/book/${b.slug}) · ${b.category_label} · ${b.reading_time_minutes} মিনিট\n  ${b.excerpt || b.subtitle || ""}`
      ),
    ].join("\n");
  } else if (path.startsWith("/book/")) {
    const slug = path.replace(/^\/book\//, "").split(/[/?#]/)[0];
    const { data: book } = await supabase
      .from("zubro_books")
      .select("slug, title, subtitle, category_label, excerpt, content, reading_time_minutes, published_at")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("is_archived", false)
      .maybeSingle();

    if (!book) {
      return new NextResponse(
        `# ৪০৪ — বইটি পাওয়া যায়নি\n\nঅনুরোধকৃত বইটি গ্রন্থশালায় খুঁজে পাওয়া যায়নি।\n\n- মূল গ্রন্থশালা: ${SITE_URL}\n- সাইটম্যাপ: ${SITE_URL}/sitemap.xml\n- এজেন্ট গাইড: ${SITE_URL}/llms.txt`,
        {
          status: 404,
          headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
        }
      );
    }
    title = book.title;
    md = [
      `# ${book.title}`,
      book.subtitle ? `_${book.subtitle}_` : "",
      "",
      `- বিভাগ: ${book.category_label}`,
      `- পাঠসময়: ${book.reading_time_minutes} মিনিট`,
      `- প্রকাশকাল: ${book.published_at}`,
      `- লিংক: ${SITE_URL}/book/${book.slug}`,
      "",
      "---",
      "",
      book.content || book.excerpt || "",
    ]
      .filter(Boolean)
      .join("\n");
  } else if (path.startsWith("/category/")) {
    const cat = path.replace(/^\/category\//, "").split(/[/?#]/)[0];
    const meta = CATEGORY_SEO[cat];
    if (!meta) {
      return new NextResponse("# ৪০৪ — বিভাগ পাওয়া যায়নি", {
        status: 404,
        headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
      });
    }
    const { data } = await supabase
      .from("zubro_books")
      .select(BOOK_LIST_COLUMNS)
      .eq("is_published", true)
      .eq("is_archived", false)
      .eq("category", meta.slug)
      .order("published_at", { ascending: false })
      .limit(30);
    const books = (data || []) as ZubroBook[];
    md = [
      `# ${meta.title}`,
      "",
      meta.description,
      "",
      ...books.map((b) => `- [${b.title}](${SITE_URL}/book/${b.slug}) — ${b.excerpt || ""}`),
    ].join("\n");
  } else if (path === "/about") {
    md = `# ZUBRO সম্পর্কে\n\nZUBRO বাংলা কথাসাহিত্যের স্বাধীন ডিজিটাল গ্রন্থশালা ও রাতের অডিও-ড্রামা রেডিও।\n\nআরও দেখুন: ${SITE_URL}/about`;
  } else if (path === "/privacy") {
    md = `# গোপনীয়তা নীতি\n\nZUBRO-তে পড়ার জন্য কোনো লগইন বা বিজ্ঞাপন ট্র্যাকিং নেই। আপনার পঠন-অগ্রগতি কেবল আপনার ব্রাউজারেই থাকে।`;
  } else if (path === "/contact") {
    md = `# যোগাযোগ\n\nঅফিসিয়াল ফেসবুক পাতা: https://www.facebook.com/403104726229128`;
  } else {
    return new NextResponse(
      `# ৪০৪ — পাতাটি পাওয়া যায়নি\n\nঅনুরোধকৃত ঠিকানাটি ZUBRO গ্রন্থশালায় পাওয়া যায়নি।\n\n- মূল গ্রন্থশালা: ${SITE_URL}\n- সাইটম্যাপ: ${SITE_URL}/sitemap.xml\n- এজেন্ট গাইড: ${SITE_URL}/llms.txt`,
      {
        status: 404,
        headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" },
      }
    );
  }

  return new NextResponse(md, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
    },
  });
}
