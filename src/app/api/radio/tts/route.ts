import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getRecommendedVoice,
  NarratorVoiceId,
  splitStoryIntoRadioSegments,
  VALID_NARRATOR_VOICES,
  VALID_RADIO_VOICES,
} from "@/lib/radio";

export const maxDuration = 30;

const TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];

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
        .filter((k) => k.length > 10)
    )
  );
}

/**
 * Wraps raw PCM L16 audio in a minimal RIFF/WAV header if a fallback model ever returns PCM instead of WAV.
 */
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

    const keys = getServerGeminiKeys();
    if (keys.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Radio narration service not configured" },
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

    // Use the exact character-casted voice when supplied & valid; otherwise fall back to segment's casted voice!
    const voiceName = VALID_RADIO_VOICES.has(requestedVoice)
      ? requestedVoice
      : segment.voice || narratorVoice;

    // Subtle vocal pacing: add tiny ellipsis breathing room on eerie ghost lines
    const speechText =
      segment.speakerRole === "ghost" && !segment.text.includes("...")
        ? `${segment.text.replace(/[।]/g, "... ")}`.trim()
        : segment.text;

    // Spread load evenly across all 3 working Gemini keys by segment index
    const startOffset = segIdx % keys.length;
    const rotatedKeys = [
      ...keys.slice(startOffset),
      ...keys.slice(0, startOffset),
    ];

    let lastStatus = 502;
    let lastError = "TTS generation failed";

    for (const model of TTS_MODELS) {
      for (const apiKey of rotatedKeys) {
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
              signal: AbortSignal.timeout(22000),
            }
          );

          if (!res.ok) {
            lastStatus = res.status;
            const errBody = await res.text();
            lastError = errBody.slice(0, 160);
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

          return new NextResponse(new Uint8Array(wav.buffer), {
            status: 200,
            headers: {
              "Content-Type": wav.contentType,
              "Content-Length": String(wav.buffer.byteLength),
              "Cache-Control":
                "public, max-age=604800, s-maxage=604800, stale-while-revalidate=2592000",
              "X-Zubro-Voice": voiceName,
              "X-Zubro-Model": model,
              "X-Zubro-Role": segment.speakerRole,
            },
          });
        } catch (err) {
          lastError = err instanceof Error ? err.message : "Network error";
        }
      }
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
