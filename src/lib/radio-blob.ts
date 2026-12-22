import { head, list, put } from "@vercel/blob";
import type { RadioCastMember, RadioSegment } from "./radio";

export interface StoredRadioScript {
  ok: true;
  aiDirected: boolean;
  narratorGender: "male" | "female";
  book: Record<string, unknown>;
  cast: RadioCastMember[];
  segments: RadioSegment[];
}

function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function makeScriptBlobPath(slug: string, narratorKey = "default"): string {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeNarr = (narratorKey || "default").replace(/[^a-zA-Z0-9_-]/g, "");
  return `radio/${safeSlug}/v3/${safeNarr}/script.json`;
}

export function makeAudioBlobPath(
  slug: string,
  segIdx: number,
  voiceName: string,
  ext: "mp3" | "wav" = "mp3"
): string {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeVoice = voiceName.replace(/[^a-zA-Z0-9_-]/g, "");
  return `radio/${safeSlug}/v3/audio/seg-${segIdx}-${safeVoice}.${ext}`;
}

export async function getPreStoredScript(
  slug: string,
  narratorKey = "default"
): Promise<StoredRadioScript | null> {
  if (!isBlobConfigured()) return null;
  const pathname = makeScriptBlobPath(slug, narratorKey);
  try {
    const meta = await head(pathname);
    if (!meta?.url) return null;
    const res = await fetch(meta.url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as StoredRadioScript;
    if (data?.ok && Array.isArray(data.segments) && data.segments.length > 0) {
      return data;
    }
  } catch {
    // Missing in Blob is normal for brand-new uncached books
  }
  return null;
}

export async function savePreStoredScript(
  slug: string,
  narratorKey: string,
  payload: StoredRadioScript
): Promise<string | null> {
  if (!isBlobConfigured()) return null;
  try {
    const pathname = makeScriptBlobPath(slug, narratorKey);
    const res = await put(pathname, JSON.stringify(payload), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json; charset=utf-8",
      cacheControlMaxAge: 2592000, // 30 days
    });
    return res.url;
  } catch {
    return null;
  }
}

export async function findPreStoredAudioUrl(
  slug: string,
  segIdx: number,
  voiceName: string
): Promise<{ url: string; contentType: string } | null> {
  if (!isBlobConfigured()) return null;
  for (const [ext, contentType] of [
    ["mp3", "audio/mpeg"],
    ["wav", "audio/wav"],
  ] as const) {
    try {
      const meta = await head(makeAudioBlobPath(slug, segIdx, voiceName, ext));
      if (meta?.url) return { url: meta.url, contentType };
    } catch {
      // Not present in this format
    }
  }
  return null;
}

export async function savePreStoredAudio(
  slug: string,
  segIdx: number,
  voiceName: string,
  buffer: Buffer,
  contentType = "audio/wav"
): Promise<string | null> {
  if (!isBlobConfigured()) return null;
  const ext = contentType.includes("mpeg") || contentType.includes("mp3") ? "mp3" : "wav";
  try {
    const res = await put(makeAudioBlobPath(slug, segIdx, voiceName, ext), buffer, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      cacheControlMaxAge: 31536000, // 1 year immutable
    });
    return res.url;
  } catch {
    return null;
  }
}

export async function listPreStoredForSlug(slug: string): Promise<string[]> {
  if (!isBlobConfigured()) return [];
  try {
    const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
    const found: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({
        prefix: `radio/${safeSlug}/v3/`,
        limit: 500,
        cursor,
      });
      for (const b of page.blobs) found.push(b.pathname);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return found;
  } catch {
    return [];
  }
}
