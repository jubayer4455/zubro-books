import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

const ALLOWED_COVER_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const hasVersion = Boolean(req.nextUrl.searchParams.get("v"));
  const supabase = getSupabaseClient();

  const { data: book } = await supabase
    .from("zubro_books")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (!book?.id) {
    return new NextResponse("Cover not found", { status: 404 });
  }

  const { data: cover } = await supabase
    .from("zubro_book_covers")
    .select("mime_type, image_base64")
    .eq("book_id", book.id)
    .maybeSingle();

  if (!cover?.image_base64) {
    return new NextResponse("Cover image empty", { status: 404 });
  }

  const cleanBase64 = cover.image_base64.replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(cleanBase64, "base64");
  const rawMime = String(cover.mime_type || "").toLowerCase().trim();
  const safeMime = ALLOWED_COVER_MIMES.has(rawMime) ? rawMime : "image/png";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": safeMime,
      "Content-Length": String(buffer.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": hasVersion
        ? "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000"
        : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
