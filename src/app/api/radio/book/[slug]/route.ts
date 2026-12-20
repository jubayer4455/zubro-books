import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  buildCastList,
  getRecommendedVoice,
  NarratorVoiceId,
  RadioCastMember,
  RadioSegment,
  resolveCastVoice,
  SceneMood,
  SpeakerRole,
  splitStoryIntoRadioSegments,
  VALID_NARRATOR_VOICES,
  VALID_SCENE_MOODS,
  VALID_SPEAKER_ROLES,
} from "@/lib/radio";

export const maxDuration = 25;

// Warm-instance 6-hour script cache (saves AI casting calls!)
const scriptCache = new Map<
  string,
  {
    expiresAt: number;
    payload: {
      ok: true;
      aiDirected: boolean;
      book: Record<string, unknown>;
      cast: RadioCastMember[];
      segments: RadioSegment[];
    };
  }
>();

const deadCastKeys = new Set<string>();

function getCastingGeminiKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY,
  ];
  return Array.from(
    new Set(
      candidates
        .flatMap((v) => String(v || "").split(/[\s,;]+/))
        .map((k) => k.trim())
        .filter((k) => k.length > 10 && !deadCastKeys.has(k))
    )
  );
}

interface CastAnnotation {
  i: number;
  role?: string;
  label?: string;
  mood?: string;
}

async function enrichSegmentsWithAICasting(
  segments: RadioSegment[],
  title: string,
  category: string,
  narratorVoice: NarratorVoiceId
): Promise<{ segments: RadioSegment[]; aiDirected: boolean }> {
  const dialogueSegs = segments.filter((s) => s.isDialogue).slice(0, 65);
  if (dialogueSegs.length === 0) return { segments, aiDirected: false };

  const keys = getCastingGeminiKeys();
  if (keys.length === 0) return { segments, aiDirected: false };

  const compactTurns = dialogueSegs.map((s) => {
    const prev = segments[s.index - 1]?.text.slice(-110) || "";
    return `[i=${s.index}] আগে: "${prev}" | সংলাপ: "${s.text.slice(0, 140)}"`;
  });

  const prompt = `তুমি একজন বাংলা রেডিও অডিও-ড্রামার কাস্টিং ডিরেক্টর।
গল্পের নাম: "${title}" (ধরন: ${category})।

নিচের প্রতিটি সংলাপ কার মুখের কথা (চরিত্রের নাম, লিঙ্গ ও বয়স) এবং ওই মুহূর্তের পরিবেশ (mood) নির্ধারণ করো।
নিয়ম:
1. পুরো গল্প জুড়ে একই চরিত্রকে সবসময় একই "role" ও একই ছোট বাংলা "label" দেবে।
2. অনুমোদিত "role": male_1, male_2, elder_male, female_1, female_2, elder_female, ghost
3. পরপর দুটি সংলাপে যদি বক্তার নাম না থাকে, প্রসঙ্গ বুঝে ২ জন ভিন্ন চরিত্রের (যেমন স্বামী=male_1, স্ত্রী=female_1) মাঝে সঠিকভাবে ভাগ করো।
4. অনুমোদিত "mood": rain_storm, horror_eerie, river_boat, train_station, forest_night, city_night, warm_memory, night_quiet
5. শুধু JSON array ফেরত দাও: [{"i": সংখ্যা, "role": "...", "label": "বাংলা নাম বা পরিচয়", "mood": "..."}]। অন্য কোনো লেখা নয়।

সংলাপ তালিকা:
${compactTurns.join("\n")}`;

  const models = [
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite-preview",
    "gemini-3-flash-preview",
  ];

  for (const model of models) {
    for (const apiKey of keys) {
      if (deadCastKeys.has(apiKey)) continue;
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.15,
                maxOutputTokens: 2200,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(8500),
          }
        );

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) deadCastKeys.add(apiKey);
          continue;
        }

        const data = await res.json();
        const rawText = (data.candidates?.[0]?.content?.parts || [])
          .map((p: { text?: string }) => p.text || "")
          .join("")
          .trim();

        const cleaned = rawText
          .replace(/^```json\s*/i, "")
          .replace(/```$/i, "")
          .trim();
        const parsed = JSON.parse(cleaned);
        if (!Array.isArray(parsed)) continue;

        const byIdx = new Map<number, CastAnnotation>();
        for (const item of parsed) {
          if (item && Number.isInteger(item.i)) byIdx.set(item.i, item);
        }

        const updated = segments.map((seg) => {
          const ann = byIdx.get(seg.index);
          if (!ann || !seg.isDialogue) return seg;

          const role = VALID_SPEAKER_ROLES.has(String(ann.role || ""))
            ? (ann.role as SpeakerRole)
            : seg.speakerRole;
          const label =
            typeof ann.label === "string" && ann.label.trim().length > 0
              ? ann.label.trim().slice(0, 28)
              : seg.speakerLabel;
          const mood = VALID_SCENE_MOODS.has(String(ann.mood || ""))
            ? (ann.mood as SceneMood)
            : seg.sceneMood;

          return {
            ...seg,
            speakerRole: role,
            speakerLabel: label,
            voice: resolveCastVoice(role, narratorVoice),
            sceneMood: mood,
          };
        });

        return { segments: updated, aiDirected: true };
      } catch {
        continue;
      }
    }
  }

  return { segments, aiDirected: false };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const reqNarrator = (req.nextUrl.searchParams.get("narrator") || "").trim();
    const cacheKey = `${slug}::${reqNarrator || "auto"}`;

    const hit = scriptCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return NextResponse.json(hit.payload, {
        status: 200,
        headers: {
          "Cache-Control":
            "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
          "X-Zubro-Script-Cache": "MEM",
        },
      });
    }

    const supabase = getSupabaseClient();
    const { data: book, error } = await supabase
      .from("zubro_books")
      .select(
        "slug, title, subtitle, category, category_label, cover_image_url, reading_time_minutes, is_series, content, published_at"
      )
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("is_archived", false)
      .maybeSingle();

    if (error || !book) {
      return NextResponse.json(
        { ok: false, error: "Book not found" },
        { status: 404 }
      );
    }

    const isSeries = Boolean(book.is_series) || book.category === "series";
    const narratorVoice: NarratorVoiceId = VALID_NARRATOR_VOICES.has(reqNarrator)
      ? (reqNarrator as NarratorVoiceId)
      : getRecommendedVoice(book.category);

    const baseSegments = splitStoryIntoRadioSegments(
      book.content || "",
      book.title || "",
      isSeries,
      book.category || "",
      narratorVoice
    );

    const { segments, aiDirected } = await enrichSegmentsWithAICasting(
      baseSegments,
      book.title || "",
      book.category || "",
      narratorVoice
    );

    const cast = buildCastList(segments);
    const payload = {
      ok: true as const,
      aiDirected,
      book: {
        slug: book.slug,
        title: book.title,
        subtitle: book.subtitle,
        category: book.category,
        category_label: book.category_label,
        cover_image_url: book.cover_image_url,
        reading_time_minutes: book.reading_time_minutes,
        recommendedVoice: narratorVoice,
        totalSegments: segments.length,
      },
      cast,
      segments,
    };

    if (scriptCache.size >= 30) {
      const oldest = scriptCache.keys().next().value;
      if (oldest) scriptCache.delete(oldest);
    }
    scriptCache.set(cacheKey, {
      expiresAt: Date.now() + 6 * 60 * 60 * 1000,
      payload,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Zubro-Script-Cache": "GEN",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to prepare radio drama script" },
      { status: 500 }
    );
  }
}
