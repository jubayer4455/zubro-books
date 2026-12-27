import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseClient } from "@/lib/supabase";
import {
  attachAdminSessionCookie,
  clearAdminSessionCookie,
  readAdminPassword,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

async function pingIndexNow(slug: string) {
  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "zubrobooks.vercel.app",
        key: "zubro4455indexnow8899key",
        keyLocation: "https://zubrobooks.vercel.app/zubro4455indexnow8899key.txt",
        urlList: [
          `https://zubrobooks.vercel.app/book/${slug}`,
          "https://zubrobooks.vercel.app/",
          "https://zubrobooks.vercel.app/sitemap.xml",
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {}
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const {
      action,
      password: bodyPassword,
      payload,
      coverBase64,
      coverMime,
      oldPassword,
      newPassword,
    } = body;

    if (action === "logout") {
      const res = NextResponse.json({ ok: true });
      clearAdminSessionCookie(res);
      return res;
    }

    const password = readAdminPassword(req, bodyPassword);
    const supabase = getSupabaseClient();

    if (action === "session" && !password) {
      return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
    }

    if (action === "verify" || action === "session") {
      const rl = checkRateLimit("admin_auth_attempt", ip, 15, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { ok: false, error: "অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।" },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }

      const { data, error } = await supabase.rpc("zubro_verify_admin", {
        p_password: password,
      });
      if (error || !data) {
        const res = NextResponse.json(
          { ok: false, error: "পাসওয়ার্ডটি সঠিক নয়!" },
          { status: 401 }
        );
        if (action === "session") clearAdminSessionCookie(res);
        return res;
      }
      const res = NextResponse.json({ ok: true, authenticated: true });
      attachAdminSessionCookie(res, password);
      return res;
    }

    if (action === "list_books") {
      if (!password) {
        return NextResponse.json(
          { ok: false, error: "লগইন সেশন পাওয়া যায়নি।" },
          { status: 401 }
        );
      }
      const rl = checkRateLimit("admin_auth_attempt", ip, 20, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { ok: false, error: "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।" },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }

      const [{ data, error }, { data: notesData }, { data: settings }] =
        await Promise.all([
          supabase.rpc("zubro_admin_list_books", {
            p_password: password,
          }),
          supabase.rpc("zubro_admin_list_notes", {
            p_password: password,
          }),
          supabase
            .from("zubro_settings")
            .select("*")
            .eq("id", 1)
            .maybeSingle(),
        ]);

      if (error || !Array.isArray(data)) {
        const res = NextResponse.json(
          { ok: false, error: error?.message || "পাসওয়ার্ডটি সঠিক নয়!" },
          { status: 401 }
        );
        clearAdminSessionCookie(res);
        return res;
      }
      const res = NextResponse.json({
        ok: true,
        books: data,
        notes: Array.isArray(notesData) ? notesData : [],
        settings,
      });
      attachAdminSessionCookie(res, password);
      return res;
    }

    if (action === "hide_note") {
      const { data, error } = await supabase.rpc("zubro_admin_hide_note", {
        p_password: password,
        p_note_id: payload?.id,
      });
      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: error?.message || "মন্তব্যটি পাওয়া যায়নি বা অনুমতি নেই।" },
          { status: 400 }
        );
      }
      if (payload?.book_slug) revalidatePath(`/book/${payload.book_slug}`);
      return NextResponse.json({ ok: true, hidden: data });
    }

    if (action === "upsert_book") {
      const { data, error } = await supabase.rpc("zubro_admin_upsert_book", {
        p_password: password,
        p_book: payload,
        p_cover_base64: coverBase64 || null,
        p_cover_mime: coverMime || "image/jpeg",
      });
      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: error?.message || "বইটি সংরক্ষণ করা যায়নি।" },
          { status: 400 }
        );
      }
      revalidatePath("/");
      revalidatePath("/sitemap.xml");
      revalidatePath("/feed.xml");
      if (data?.category) revalidatePath(`/category/${data.category}`);
      if (data?.slug) {
        revalidatePath(`/book/${data.slug}`);
        revalidatePath(`/api/cover/${data.slug}`);
        if (data.is_published) {
          void pingIndexNow(data.slug);
        }
      }
      return NextResponse.json({ ok: true, book: data });
    }

    if (action === "archive_book") {
      const { data, error } = await supabase.rpc("zubro_admin_archive_book", {
        p_password: password,
        p_book_id: payload?.id,
      });
      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: error?.message || "বইটি আর্কাইভ করা যায়নি।" },
          { status: 400 }
        );
      }
      revalidatePath("/");
      revalidatePath("/sitemap.xml");
      revalidatePath("/feed.xml");
      return NextResponse.json({ ok: true, archived: data });
    }

    if (action === "update_settings") {
      const { data, error } = await supabase.rpc(
        "zubro_admin_update_settings",
        {
          p_password: password,
          p_settings: payload,
        }
      );
      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: error?.message || "সেটিংস সংরক্ষণ করা যায়নি।" },
          { status: 400 }
        );
      }
      revalidatePath("/");
      revalidatePath("/about");
      revalidatePath("/contact");
      return NextResponse.json({ ok: true, settings: data });
    }

    if (action === "change_password") {
      const effectiveOld =
        typeof oldPassword === "string" && oldPassword.trim()
          ? oldPassword.trim()
          : password;
      const rl = checkRateLimit("admin_auth_attempt", ip, 10, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { ok: false, error: "কিছুক্ষণ পরে আবার চেষ্টা করুন।" },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }
      const { data, error } = await supabase.rpc(
        "zubro_admin_change_password",
        {
          p_old_password: effectiveOld,
          p_new_password: newPassword || "",
        }
      );
      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: error?.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি।" },
          { status: 400 }
        );
      }
      const res = NextResponse.json({ ok: true, changed: data });
      attachAdminSessionCookie(res, String(newPassword).trim());
      return res;
    }

    return NextResponse.json(
      { ok: false, error: "Invalid action" },
      { status: 400 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
