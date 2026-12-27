import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseClient } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get("slug") || "").trim().slice(0, 120);
  if (!slug) {
    return NextResponse.json({ ok: true, notes: [] });
  }
  const supabase = getSupabaseClient();
  const { data } = await supabase
    .from("zubro_reader_notes")
    .select("id, book_slug, reader_name, note_text, created_at")
    .eq("book_slug", slug)
    .eq("is_hidden", false)
    .order("created_at", { ascending: false })
    .limit(40);

  return NextResponse.json({ ok: true, notes: data || [] });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit("notes_post", ip, 8, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: "কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const slug = typeof body?.slug === "string" ? body.slug.trim().slice(0, 120) : "";
    const name =
      typeof body?.name === "string"
        ? body.name.trim().slice(0, 50)
        : "নামহীন পাঠক";
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : "";

    if (!slug || note.length < 3) {
      return NextResponse.json(
        { ok: false, error: "অনুগ্রহ করে অন্তত ৩ অক্ষরের অনুভূতি লিখুন।" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("zubro_add_reader_note", {
      p_slug: slug,
      p_name: name || "নামহীন পাঠক",
      p_note: note,
    });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    revalidatePath(`/book/${slug}`);
    return NextResponse.json({ ok: true, note: data });
  } catch {
    return NextResponse.json(
      { ok: false, error: "মন্তব্য সংরক্ষণ করা যায়নি।" },
      { status: 500 }
    );
  }
}
