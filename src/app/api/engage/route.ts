import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit("engage_post", ip, 60, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded" },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const slug = typeof body?.slug === "string" ? body.slug.trim().slice(0, 120) : "";
    const type = body?.type === "like" ? "like" : body?.type === "view" ? "view" : null;

    if (!slug || !type) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    if (type === "like") {
      const { data } = await supabase.rpc("zubro_increment_likes", { p_slug: slug });
      return NextResponse.json({ ok: true, count: data ?? 0 });
    }

    const { data } = await supabase.rpc("zubro_increment_views", { p_slug: slug });
    return NextResponse.json({ ok: true, count: data ?? 0 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
