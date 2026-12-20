import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  buildCastList,
  getRecommendedVoice,
  NarratorVoiceId,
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
        .filter((k) => k.length > 10)
    )
  );
}

interface CastAnnotation {
  i: number;
  role?: string;
  label?: string;
  mood?: string;
}

/**
 * Lightweight Gemini Flash Lite Audio-Drama Casting Director.
 * Inspects dialogue lines with their immediate context to assign consistent character names,
 * accurate genders/ages (male vs female vs elder vs ghost), and scene ambience mood!
 */
async function enrichSegmentsWithAICasting(
  segments: RadioSegment[],
  title: string,
  category: string,
  narratorVoice: NarratorVoiceId
): Promise<{ segments: RadioSegment[]; aiDirected: boolean }> {
  const dialogueSegs = segments.filter((s) => s.isDialogue).slice(0, 60);
  if (dialogueSegs.length === 0) {
    return { segments, aiDirected: false };
  }

  const keys = getCastingGeminiKeys();
  if (keys.length === 0) {
    return { segments, aiDirected: false };
  }

  // Compact script view: dialogue line + brief preceding context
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

  const models = ["gemini-flash-lite-latest", "gemini-3.1-flash-lite-preview"];

  for (const model of models) {
    for (const apiKey of keys) {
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
                temperature: 0.2,
                maxOutputTokens: 2048,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(8500),
          }
        );

        if (!res.ok) continue;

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
          if (item && Number.isInteger(item.i)) {
            byIdx.set(item.i, item);
          }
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

    return NextResponse.json(
      {
        ok: true,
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
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, max-age=1800, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to prepare radio drama script" },
      { status: 500 }
    );
  }
}
