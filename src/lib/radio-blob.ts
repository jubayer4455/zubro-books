import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase";
import type { RadioCastMember, RadioSegment } from "./radio";

export const RADIO_STORAGE_BUCKET = "zubro-radio-audio";

export interface StoredRadioScript {
  ok: true;
  aiDirected: boolean;
  narratorGender: "male" | "female";
  book: Record<string, unknown>;
  cast: RadioCastMember[];
  segments: RadioSegment[];
}

export interface BlobInventory {
  pathnames: string[];
  urlMap: Record<string, string>;
}

function getStoreKey(override?: string): string {
  return (override || process.env.ZUBRO_AUDIO_STORE_KEY || "").trim();
}

export function isStorageConfigured(storeKeyOverride?: string): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && getStoreKey(storeKeyOverride));
}

export function makePublicStorageUrl(objectPath: string): string {
  const cleanPath = objectPath.replace(/^\/+/, "");
  return `${SUPABASE_URL}/storage/v1/object/public/${RADIO_STORAGE_BUCKET}/${cleanPath}`;
}

export function isValidLiveStorageUrl(url: unknown): url is string {
  return (
    typeof url === "string" &&
    url.startsWith("https://") &&
    !url.includes(".public.blob.vercel-storage.com")
  );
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

async function listObjectsByPrefix(
  prefix: string
): Promise<{ name: string; updated_at?: string }[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/zubro_list_radio_objects`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_prefix: prefix }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as { name?: string; updated_at?: string }[];
    if (!Array.isArray(rows)) return [];
    return rows.filter((r): r is { name: string; updated_at?: string } =>
      Boolean(r?.name)
    );
  } catch {
    return [];
  }
}

async function uploadStorageObject(
  objectPath: string,
  body: Buffer | string,
  contentType: string,
  cacheControlSeconds: number,
  storeKeyOverride?: string
): Promise<{ url: string | null; error?: string }> {
  const storeKey = getStoreKey(storeKeyOverride);
  if (!storeKey) {
    return { url: null, error: "ZUBRO_AUDIO_STORE_KEY is not configured" };
  }

  try {
    const cleanPath = objectPath.replace(/^\/+/, "");
    const payload: BodyInit =
      typeof body === "string" ? body : new Uint8Array(body);

    const res = await fetch(
      `${SUPABASE_URL}/storage/v1/object/${RADIO_STORAGE_BUCKET}/${cleanPath}`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "x-zubro-store-key": storeKey,
          "x-upsert": "true",
          "cache-control": `max-age=${cacheControlSeconds}`,
          "Content-Type": contentType,
        },
        body: payload,
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        url: null,
        error: `Supabase Storage HTTP ${res.status}: ${errText.slice(0, 180)}`,
      };
    }

    return { url: makePublicStorageUrl(cleanPath) };
  } catch (err) {
    return {
      url: null,
      error: err instanceof Error ? err.message : "Supabase upload failed",
    };
  }
}

export async function getPreStoredScript(
  slug: string,
  narratorKey = "default"
): Promise<StoredRadioScript | null> {
  const pathname = makeScriptBlobPath(slug, narratorKey);
  try {
    const matches = await listObjectsByPrefix(pathname);
    const exact = matches.find((m) => m.name === pathname);
    if (!exact) return null;

    const stamp = exact.updated_at ? Date.parse(exact.updated_at) || Date.now() : Date.now();
    const res = await fetch(`${makePublicStorageUrl(pathname)}?t=${stamp}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as StoredRadioScript;
    if (!data?.ok || !Array.isArray(data.segments) || data.segments.length === 0) {
      return null;
    }

    // Filter out any legacy invalid external storage URLs
    const cleanSegments = data.segments.map((seg) => ({
      ...seg,
      audioUrl: isValidLiveStorageUrl(seg.audioUrl) ? seg.audioUrl : undefined,
    }));
    const allValid = cleanSegments.every((s) => Boolean(s.audioUrl));
    return {
      ...data,
      book: {
        ...(data.book || {}),
        audioPreGenerated: Boolean(data.book?.audioPreGenerated) && allValid,
      },
      segments: cleanSegments,
    };
  } catch {
    return null;
  }
}

export async function savePreStoredScript(
  slug: string,
  narratorKey: string,
  payload: StoredRadioScript,
  storeKeyOverride?: string
): Promise<string | null> {
  const out = await savePreStoredScriptDetailed(slug, narratorKey, payload, storeKeyOverride);
  return out.url;
}

export async function savePreStoredScriptDetailed(
  slug: string,
  narratorKey: string,
  payload: StoredRadioScript,
  storeKeyOverride?: string
): Promise<{ url: string | null; error?: string }> {
  const pathname = makeScriptBlobPath(slug, narratorKey);
  return uploadStorageObject(
    pathname,
    JSON.stringify(payload),
    "application/json; charset=utf-8",
    3600,
    storeKeyOverride
  );
}

export async function findPreStoredAudioUrl(
  slug: string,
  segIdx: number,
  voiceName: string
): Promise<{ url: string; contentType: string } | null> {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeVoice = voiceName.replace(/[^a-zA-Z0-9_-]/g, "");
  const basePrefix = `radio/${safeSlug}/v3/audio/seg-${segIdx}-${safeVoice}.`;
  const rows = await listObjectsByPrefix(basePrefix);
  if (rows.length === 0) return null;

  const mp3Path = makeAudioBlobPath(slug, segIdx, voiceName, "mp3");
  if (rows.some((r) => r.name === mp3Path)) {
    return { url: makePublicStorageUrl(mp3Path), contentType: "audio/mpeg" };
  }
  const wavPath = makeAudioBlobPath(slug, segIdx, voiceName, "wav");
  if (rows.some((r) => r.name === wavPath)) {
    return { url: makePublicStorageUrl(wavPath), contentType: "audio/wav" };
  }
  return null;
}

export async function savePreStoredAudio(
  slug: string,
  segIdx: number,
  voiceName: string,
  buffer: Buffer,
  contentType = "audio/mpeg",
  storeKeyOverride?: string
): Promise<string | null> {
  const out = await savePreStoredAudioDetailed(
    slug,
    segIdx,
    voiceName,
    buffer,
    contentType,
    storeKeyOverride
  );
  return out.url;
}

export async function savePreStoredAudioDetailed(
  slug: string,
  segIdx: number,
  voiceName: string,
  buffer: Buffer,
  contentType = "audio/mpeg",
  storeKeyOverride?: string
): Promise<{ url: string | null; pathname: string; error?: string }> {
  const ext =
    contentType.includes("mpeg") || contentType.includes("mp3") ? "mp3" : "wav";
  const pathname = makeAudioBlobPath(slug, segIdx, voiceName, ext);
  const res = await uploadStorageObject(
    pathname,
    buffer,
    contentType,
    31536000,
    storeKeyOverride
  );
  return { ...res, pathname };
}

export async function listPreStoredForSlug(slug: string): Promise<BlobInventory> {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  const rows = await listObjectsByPrefix(`radio/${safeSlug}/v3/`);
  const pathnames: string[] = [];
  const urlMap: Record<string, string> = {};
  for (const row of rows) {
    pathnames.push(row.name);
    urlMap[row.name] = makePublicStorageUrl(row.name);
  }
  return { pathnames, urlMap };
}
