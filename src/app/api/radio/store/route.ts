import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  listPreStoredForSlug,
  makeScriptBlobPath,
  savePreStoredAudioDetailed,
  savePreStoredScriptDetailed,
  StoredRadioScript,
} from "@/lib/radio-blob";

export const maxDuration = 30;

async function resolveStoreToken(req: NextRequest): Promise<string | null> {
  const authHeader = (req.headers.get("authorization") || "").trim();
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.headers.get("x-zubro-store-key") || "").trim();

  if (!token) return null;

  const configuredKey = (process.env.ZUBRO_AUDIO_STORE_KEY || "").trim();
  if (configuredKey && token === configuredKey) {
    return configuredKey;
  }

  try {
    const supabase = getSupabaseClient();
    const { data } = await supabase.rpc("zubro_verify_admin", {
      p_password: token,
    });
    if (Boolean(data)) {
      return configuredKey || token;
    }
  } catch {
    // Unauthorized
  }
  return null;
}

export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get("slug") || "").trim();
  if (!slug) {
    return NextResponse.json({ ok: false, error: "Missing slug" }, { status: 400 });
  }
  const inv = await listPreStoredForSlug(slug);
  const audioFiles = inv.pathnames.filter((f) => f.includes("/audio/seg-"));
  const hasScript = inv.pathnames.some((f) => f.endsWith("/default/script.json"));
  return NextResponse.json({
    ok: true,
    slug,
    storage: "supabase",
    hasScript,
    audioCount: audioFiles.length,
    files: inv.pathnames,
    urlMap: inv.urlMap,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const storeKey = await resolveStoreToken(req);
    if (!storeKey) {
      const rl = checkRateLimit("radio_store_auth_fail", ip, 10, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { ok: false, error: "Too many unauthorized attempts" },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const type = String(body?.type || "");

    if (type === "audio") {
      const slug = String(body?.slug || "").trim();
      const segIdx = Number(body?.segIdx ?? -1);
      const voice = String(body?.voice || "").trim();
      const dataBase64 = String(body?.dataBase64 || "").trim();
      const contentType = String(body?.contentType || "audio/mpeg").trim();

      if (!slug || !Number.isInteger(segIdx) || segIdx < 0 || !voice || !dataBase64) {
        return NextResponse.json(
          { ok: false, error: "Invalid audio payload" },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(dataBase64, "base64");
      const uploaded = await savePreStoredAudioDetailed(
        slug,
        segIdx,
        voice,
        buffer,
        contentType,
        storeKey
      );

      if (!uploaded.url) {
        return NextResponse.json(
          { ok: false, error: uploaded.error || "Supabase audio upload failed" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        pathname: uploaded.pathname,
        url: uploaded.url,
        bytes: buffer.byteLength,
      });
    }

    if (type === "script") {
      const slug = String(body?.slug || "").trim();
      const narratorKey = String(body?.narratorKey || "default").trim();
      const payload = body?.scriptPayload as StoredRadioScript | undefined;

      if (!slug || !payload || !Array.isArray(payload.segments)) {
        return NextResponse.json(
          { ok: false, error: "Invalid script payload" },
          { status: 400 }
        );
      }

      const saved = await savePreStoredScriptDetailed(
        slug,
        narratorKey,
        payload,
        storeKey
      );
      if (!saved.url) {
        return NextResponse.json(
          { ok: false, error: saved.error || "Supabase script upload failed" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        pathname: makeScriptBlobPath(slug, narratorKey),
        url: saved.url,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported upload type" },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
