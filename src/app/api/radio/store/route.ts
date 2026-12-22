import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getSupabaseClient } from "@/lib/supabase";
import {
  listPreStoredForSlug,
  makeAudioBlobPath,
  makeScriptBlobPath,
  savePreStoredScript,
  StoredRadioScript,
} from "@/lib/radio-blob";

export const maxDuration = 30;

async function isAuthorizedStoreRequest(req: NextRequest): Promise<boolean> {
  const authHeader = (req.headers.get("authorization") || "").trim();
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.headers.get("x-zubro-store-key") || "").trim();

  if (!token) return false;

  const configuredKey = (process.env.ZUBRO_AUDIO_STORE_KEY || "").trim();
  if (configuredKey && token === configuredKey) {
    return true;
  }

  try {
    const supabase = getSupabaseClient();
    const { data } = await supabase.rpc("zubro_verify_admin", {
      p_password: token,
    });
    return Boolean(data);
  } catch {
    return false;
  }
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
    hasScript,
    audioCount: audioFiles.length,
    files: inv.pathnames,
    urlMap: inv.urlMap,
  });
}

export async function POST(req: NextRequest) {
  try {
    const allowed = await isAuthorizedStoreRequest(req);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        { ok: false, error: "BLOB_READ_WRITE_TOKEN is not configured" },
        { status: 503 }
      );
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

      const ext = contentType.includes("mpeg") || contentType.includes("mp3") ? "mp3" : "wav";
      const pathname = makeAudioBlobPath(slug, segIdx, voice, ext);
      const buffer = Buffer.from(dataBase64, "base64");

      const uploaded = await put(pathname, buffer, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
        cacheControlMaxAge: 31536000,
      });

      return NextResponse.json({
        ok: true,
        pathname,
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

      const url = await savePreStoredScript(slug, narratorKey, payload);
      return NextResponse.json({
        ok: Boolean(url),
        pathname: makeScriptBlobPath(slug, narratorKey),
        url,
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
