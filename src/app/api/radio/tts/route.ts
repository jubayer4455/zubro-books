import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getRecommendedVoice,
  NarratorVoiceId,
  splitStoryIntoRadioSegments,
  VALID_NARRATOR_VOICES,
  VALID_RADIO_VOICES,
} from "@/lib/radio";
import { findPreStoredAudioUrl, savePreStoredAudio } from "@/lib/radio-blob";
import { synthesizeEdgeBengaliMp3 } from "@/lib/edge-tts";

export const maxDuration = 60;

// 4 verified live Bengali TTS models × 3 healthy Gemini keys = 12-way failover!
const TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-3.8-flash-lite-tts",
  "gemini-2.5-flash-preview-tts",
];

// Warm-instance caches & cooldowns (zero wasted retries on dead/rate-limited keys)
const wavMemoryCache = new Map<
  string,
  { buffer: Buffer; contentType: string; model: string; role: string }
>();
const deadKeys = new Set<string>();
const rateLimitedUntil = new Map<string, number>();

function getServerGeminiKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_BACKUP,
  ];
  return Array.from(
    new Set(
      candidates
        .flatMap((v) => String(v || "").split(/[\s,;]+/))
        .map((k) => k.trim())
        .filter((k) => k.length > 10 && !deadKeys.has(k))
    )
  );
}

function ensureWavBuffer(
  rawBuf: Buffer,
  mimeType: string
): { buffer: Buffer; contentType: string } {
  const lower = (mimeType || "").toLowerCase();
  if (
    lower.includes("wav") ||
    (rawBuf.length >= 4 && rawBuf.subarray(0, 4).toString("ascii") === "RIFF")
  ) {
    return { buffer: rawBuf, contentType: "audio/wav" };
  }
  const rateMatch = lower.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + rawBuf.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(rawBuf.length, 40);
  return { buffer: Buffer.concat([header, rawBuf]), contentType: "audio/wav" };
}

function audioResponse(
  buffer: Buffer,
  contentType: string,
  voiceName: string,
  model: string,
  role: string,
  cacheStatus: "MEM" | "BLOB" | "GEN"
) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buffer.byteLength),
      // Immutable 1-year Edge CDN caching: once generated, instant for everyone!
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Zubro-Voice": voiceName,
      "X-Zubro-Model": model,
      "X-Zubro-Role": role,
      "X-Zubro-Cache": cacheStatus,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const slug = (req.nextUrl.searchParams.get("slug") || "").trim();
    const segIdx = Number(req.nextUrl.searchParams.get("seg") ?? "0");
    const requestedVoice = (req.nextUrl.searchParams.get("voice") || "").trim();
    const requestedNarrator = (
      req.nextUrl.searchParams.get("narrator") || ""
    ).trim();

    if (!slug || !Number.isInteger(segIdx) || segIdx < 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid slug or segment index" },
        { status: 400 }
      );
    }

    const version = (req.nextUrl.searchParams.get("v") || "3").trim();
    const memKey = `${version}::${slug}::${requestedNarrator || "auto"}::${requestedVoice || "auto"}::${segIdx}`;
    const memHit = wavMemoryCache.get(memKey);
    if (memHit) {
      return audioResponse(
        memHit.buffer,
        memHit.contentType,
        requestedVoice || "auto",
        memHit.model,
        memHit.role,
        "MEM"
      );
    }

    // Check permanent Vercel Blob store BEFORE touching Supabase or Gemini TTS API!
    if (requestedVoice && VALID_RADIO_VOICES.has(requestedVoice)) {
      const preStored = await findPreStoredAudioUrl(slug, segIdx, requestedVoice);
      if (preStored) {
        const blobRes = await fetch(preStored.url, { signal: AbortSignal.timeout(8000) });
        if (blobRes.ok) {
          const buf = Buffer.from(await blobRes.arrayBuffer());
          return audioResponse(buf, preStored.contentType, requestedVoice, "blob-stored", "cast", "BLOB");
        }
      }
    }

    const keys = getServerGeminiKeys();
    if (keys.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Radio narration service temporarily unavailable" },
        { status: 503 }
      );
    }

    const supabase = getSupabaseClient();
    const { data: book } = await supabase
      .from("zubro_books")
      .select("title, category, is_series, content")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("is_archived", false)
      .maybeSingle();

    if (!book?.content) {
      return NextResponse.json(
        { ok: false, error: "Story not found" },
        { status: 404 }
      );
    }

    const isSeries = Boolean(book.is_series) || book.category === "series";
    const narratorVoice: NarratorVoiceId = VALID_NARRATOR_VOICES.has(
      requestedNarrator
    )
      ? (requestedNarrator as NarratorVoiceId)
      : getRecommendedVoice(book.category);

    const segments = splitStoryIntoRadioSegments(
      book.content,
      book.title || "",
      isSeries,
      book.category || "",
      narratorVoice
    );
    const segment = segments[segIdx];
    if (!segment) {
      return NextResponse.json(
        { ok: false, error: "Segment out of range" },
        { status: 404 }
      );
    }

    const voiceName = VALID_RADIO_VOICES.has(requestedVoice)
      ? requestedVoice
      : segment.voice || narratorVoice;

    const speechText =
      (segment.speakerRole === "ghost" ||
        segment.speakerRole === "female_ghost") &&
      !segment.text.includes("...")
        ? segment.text.replace(/।/g, "... ").trim()
        : segment.text;

    const startOffset = segIdx % keys.length;
    const rotatedKeys = [
      ...keys.slice(startOffset),
      ...keys.slice(0, startOffset),
    ];

    const reqStartMs = Date.now();
    const DEADLINE_MS = 38_000;
    const now = Date.now();
    let lastStatus = 502;
    let lastError = "TTS generation failed";

    for (const model of TTS_MODELS) {
      if (Date.now() - reqStartMs > DEADLINE_MS) break;
      for (const apiKey of rotatedKeys) {
        if (Date.now() - reqStartMs > DEADLINE_MS) break;
        if (deadKeys.has(apiKey)) continue;
        const coolKey = `${apiKey}::${model}`;
        if ((rateLimitedUntil.get(coolKey) || 0) > now) continue;

        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
              apiKey
            )}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: speechText }] }],
                generationConfig: {
                  responseModalities: ["AUDIO"],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                },
              }),
              signal: AbortSignal.timeout(10500),
            }
          );

          if (!res.ok) {
            lastStatus = res.status;
            const errBody = await res.text();
            lastError = errBody.slice(0, 140);
            if (res.status === 401 || res.status === 403) {
              deadKeys.add(apiKey);
            } else if (res.status === 429) {
              const isDaily = /PerDay|per day|FreeTier/i.test(errBody);
              // Immediate 1h cooldown on PerDay limit so zero time is wasted retrying exhausted free-tier keys!
              rateLimitedUntil.set(coolKey, Date.now() + (isDaily ? 3600_000 : 20_000));
            }
            continue;
          }

          const data = await res.json();
          const inline = (data.candidates?.[0]?.content?.parts || []).find(
            (p: { inlineData?: { data?: string; mimeType?: string } }) =>
              p?.inlineData?.data
          )?.inlineData;

          if (!inline?.data) {
            lastError = "Empty audio payload";
            continue;
          }

          const rawBuf = Buffer.from(inline.data, "base64");
          const wav = ensureWavBuffer(rawBuf, inline.mimeType || "audio/wav");

          // Check Blob again with resolved cast voice before generating via Gemini
          if (!requestedVoice) {
            const preStored = await findPreStoredAudioUrl(slug, segIdx, voiceName);
            if (preStored) {
              const blobRes = await fetch(preStored.url, { signal: AbortSignal.timeout(8000) });
              if (blobRes.ok) {
                const buf = Buffer.from(await blobRes.arrayBuffer());
                return audioResponse(buf, preStored.contentType, voiceName, "blob-stored", segment.speakerRole, "BLOB");
              }
            }
          }

          if (wavMemoryCache.size >= 40) {
            const oldest = wavMemoryCache.keys().next().value;
            if (oldest) wavMemoryCache.delete(oldest);
          }
          wavMemoryCache.set(memKey, {
            buffer: wav.buffer,
            contentType: "audio/wav",
            model,
            role: segment.speakerRole,
          });

          // Persist permanently to Vercel Blob so no future listener ever calls Gemini again!
          await savePreStoredAudio(slug, segIdx, voiceName, wav.buffer, "audio/wav");

          return audioResponse(
            wav.buffer,
            "audio/wav",
            voiceName,
            model,
            segment.speakerRole,
            "GEN"
          );
        } catch (err) {
          lastError = err instanceof Error ? err.message : "Network error";
        }
      }
    }

    // Unlimited Bangladeshi Neural Fallback (bn-BD) if ALL Gemini keys hit daily limit — saves to Blob!
    const edgeMp3 = await synthesizeEdgeBengaliMp3(
      speechText,
      segment.speakerRole,
      narratorVoice
    );
    if (edgeMp3) {
      if (wavMemoryCache.size >= 40) {
        const oldest = wavMemoryCache.keys().next().value;
        if (oldest) wavMemoryCache.delete(oldest);
      }
      wavMemoryCache.set(memKey, {
        buffer: edgeMp3,
        contentType: "audio/mpeg",
        model: "bn-bd-neural-fallback",
        role: segment.speakerRole,
      });
      await savePreStoredAudio(slug, segIdx, voiceName, edgeMp3, "audio/mpeg");
      return audioResponse(
        edgeMp3,
        "audio/mpeg",
        voiceName,
        "bn-bd-neural-fallback",
        segment.speakerRole,
        "GEN"
      );
    }

    return NextResponse.json(
      { ok: false, error: lastError },
      { status: lastStatus === 429 ? 429 : 502 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 }
    );
  }
}
