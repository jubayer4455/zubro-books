import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { isAuthorizedInternalRequest } from "@/lib/admin-auth";
import {
  buildCastList,
  detectStoryNarratorGender,
  getRecommendedVoiceForStory,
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
import {
  getPreStoredScript,
  listPreStoredForSlug,
  makeAudioBlobPath,
} from "@/lib/radio-blob";

export const maxDuration = 60;

// Warm-instance 6-hour script cache (v3 key)
const scriptCache = new Map<
  string,
  {
    expiresAt: number;
    payload: {
      ok: true;
      aiDirected: boolean;
      narratorGender: "male" | "female";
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

interface CastLineAnnotation {
  i: number;
  speaker?: string;
  role?: string;
  mood?: string;
}

interface DirectorOutput {
  narratorGender?: "male" | "female";
  narratorName?: string;
  characters?: { label: string; role: string }[];
  lines?: CastLineAnnotation[];
}

function normalizeLabel(s: string): string {
  const cleaned = String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 28);
  if (/^(narrator|storyteller|host)$/i.test(cleaned)) return "কথক";
  if (/^(ghost|spirit)$/i.test(cleaned)) return "অদৃশ্য কণ্ঠ";
  if (/^(male_?\d*|man)$/i.test(cleaned)) return "পুরুষ চরিত্র";
  if (/^(female_?\d*|woman)$/i.test(cleaned)) return "নারী চরিত্র";
  return cleaned;
}

/**
 * Ensures NO two distinct same-gender characters collapse onto the exact same voice,
 * and ensures female spirits ALWAYS receive a female voice (female_ghost -> Leda)!
 */
function pickUniqueRoleForCharacter(
  requestedRole: SpeakerRole,
  usedRolesByGender: { male: Set<SpeakerRole>; female: Set<SpeakerRole> }
): SpeakerRole {
  if (requestedRole === "narrator") return "narrator";
  if (requestedRole === "female_ghost") return "female_ghost";
  if (requestedRole === "ghost") return "ghost";

  const isFemale =
    requestedRole === "female_1" ||
    requestedRole === "female_2" ||
    requestedRole === "elder_female";

  if (isFemale) {
    if (!usedRolesByGender.female.has(requestedRole)) {
      usedRolesByGender.female.add(requestedRole);
      return requestedRole;
    }
    const pool: SpeakerRole[] = ["female_1", "female_2", "elder_female"];
    const unused = pool.find((r) => !usedRolesByGender.female.has(r));
    if (unused) {
      usedRolesByGender.female.add(unused);
      return unused;
    }
    return requestedRole;
  }

  if (!usedRolesByGender.male.has(requestedRole)) {
    usedRolesByGender.male.add(requestedRole);
    return requestedRole;
  }
  const pool: SpeakerRole[] = ["male_1", "male_2", "elder_male"];
  const unused = pool.find((r) => !usedRolesByGender.male.has(r));
  if (unused) {
    usedRolesByGender.male.add(unused);
    return unused;
  }
  return requestedRole;
}

async function callDirectorJson(
  prompt: string,
  keys: string[]
): Promise<DirectorOutput | null> {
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
                temperature: 0.1,
                maxOutputTokens: 3200,
                responseMimeType: "application/json",
              },
            }),
            signal: AbortSignal.timeout(11000),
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
        if (parsed && typeof parsed === "object") return parsed as DirectorOutput;
      } catch {
        continue;
      }
    }
  }
  return null;
}

/**
 * Full-Story AI Audio-Drama Casting Director (v3):
 * 1. Reads opening 900 chars to accurately determine narrator's TRUE gender ("আমি" = স্বামী/পুরুষ নাকি স্ত্রী/নারী!)
 * 2. Sends BOTH আগে (BEFORE) AND পরে (AFTER) context for every dialogue turn so post-quote attributions
 *    like `"সাবধানে থাকতে পারো না?" সে ফিসফিস করে বলল। আমি হাসলাম।` are assigned 100% accurately!
 * 3. Uses female_ghost (Leda) for female ghosts/radio voices (e.g. সুরাইয়া), NEVER male Enceladus!
 * 4. Deduplicates voices across distinct character names so two guys/girls never sound identical!
 */
async function directFullStory(
  segments: RadioSegment[],
  rawContent: string,
  title: string,
  category: string,
  reqNarrator: string
): Promise<{
  segments: RadioSegment[];
  narratorVoice: NarratorVoiceId;
  narratorGender: "male" | "female";
  aiDirected: boolean;
}> {
  const heuristicGender = detectStoryNarratorGender(rawContent, category);
  const manualNarrator = VALID_NARRATOR_VOICES.has(reqNarrator)
    ? (reqNarrator as NarratorVoiceId)
    : null;

  const dialogueSegs = segments.filter((s) => s.isDialogue);
  const keys = getCastingGeminiKeys();

  if (dialogueSegs.length === 0 || keys.length === 0) {
    const fallbackNarrator =
      manualNarrator ||
      getRecommendedVoiceForStory(rawContent, category, heuristicGender);
    return {
      segments: segments.map((seg) => ({
        ...seg,
        voice: resolveCastVoice(seg.speakerRole, fallbackNarrator),
      })),
      narratorVoice: fallbackNarrator,
      narratorGender: heuristicGender,
      aiDirected: false,
    };
  }

  const openingCtx = String(rawContent || "").replace(/\s+/g, " ").slice(0, 950);

  // Chunk into batches of 45 dialogue turns so long stories stay 100% directed end-to-end
  const BATCH_SIZE = 45;
  const batches: RadioSegment[][] = [];
  for (let start = 0; start < dialogueSegs.length; start += BATCH_SIZE) {
    batches.push(dialogueSegs.slice(start, start + BATCH_SIZE));
  }

  let detectedGender: "male" | "female" = heuristicGender;
  let narratorName = "";
  const characterRoleMap = new Map<string, SpeakerRole>();
  const lineAnnotations = new Map<number, CastLineAnnotation>();
  let aiSuccess = false;

  for (let bIdx = 0; bIdx < batches.length; bIdx++) {
    const batch = batches[bIdx];
    const compactTurns = batch.map((s) => {
      const prev = segments[s.index - 1]?.text.slice(-130) || "";
      const next = segments[s.index + 1]?.text.slice(0, 140) || "";
      return `[i=${s.index}] আগে: "${prev}" | সংলাপ: "${s.text.slice(0, 150)}" | পরে: "${next}"`;
    });

    const knownCharsNote =
      characterRoleMap.size > 0
        ? `আগের পর্বে নির্ধারিত চরিত্র: ${Array.from(characterRoleMap.entries())
            .map(([name, role]) => `${name}=${role}`)
            .join(", ")} (অবশ্যই একই নাম ও role রাখবে!)`
        : "";

    const prompt = `তুমি একজন অভিজ্ঞ বাংলা রেডিও অডিও-ড্রামা পরিচালক।
গল্পের নাম: "${title}" (ধরন: ${category})।

গল্পের শুরুর অংশ (মূল কথক "আমি"-র লিঙ্গ ও প্রধান চরিত্র বুঝতে):
"${openingCtx}"

${knownCharsNote}

গুরুত্বপূর্ণ নিয়ম:
1. আগে নির্ধারণ করো গল্পের প্রথম পুরুষ কথক "আমি" পুরুষ (male) নাকি নারী (female)। যেমন: "নীলু আমার স্ত্রী" -> অবশ্যই narratorGender = "male"। "আমার স্বামী" -> অবশ্যই narratorGender = "female"।
2. প্রতিটি সংলাপের **আগে ও পরে** দুটো লাইনই মন দিয়ে পড়ে ঠিক করো সংলাপটি কে বলেছে! বাংলা গল্পে প্রায়ই উদ্ধৃতির **পরে** লেখা থাকে: যেমন "স্থপতি হয়ে নিজের ঘরের ছাদ সামলাতে পারো না?" — পরে: "সে ফিসফিস করে বলল। আমি হাসলাম।" -> এখানে 'সে' (স্ত্রী/নীলু) বলছে, 'আমি' (স্বামী/স্থপতি) নয়!
3. অনুমোদিত role তালিকা:
   - "narrator" (যখন মূল কথক "আমি" নিজে কথা বলছে — যাতে কথক ও তার সংলাপের কণ্ঠ মিলে থাকে!)
   - "male_1" (তরুণ/মধ্যবয়সী পুরুষ চরিত্র ১)
   - "male_2" (আরেকজন ভিন্ন পুরুষ চরিত্র ২)
   - "elder_male" (বয়স্ক/গম্ভীর পুরুষ: বাবা, মাস্টার, সাহেব, দাদু)
   - "female_1" (নারী চরিত্র ১: স্ত্রী, প্রেমিকা, তরুণী)
   - "female_2" (আরেকজন ভিন্ন নারী চরিত্র ২)
   - "elder_female" (বয়স্ক নারী: মা, চাচি, দাদি)
   - "ghost" (অদৃশ্য পুরুষ কণ্ঠ বা লিঙ্গহীন ভুতুড়ে ফিসফিস)
   - "female_ghost" (অদৃশ্য নারী কণ্ঠ বা নারী ভূত/রেডিওর নারী ঘোষক — যেমন সুরাইয়া!)
4. **নারী চরিত্র/নারী ভূতকে কখনোই male বা ghost (Enceladus) দেবে না!** নারী ভূতের জন্য অবশ্যই "female_ghost" বা "female_1" দেবে।
5. ভিন্ন দুটি পুরুষ চরিত্রকে কখনোই একই role (যেমন দুজনকেই male_1) দেবে না।
6. অনুমোদিত mood: rain_storm, horror_eerie, river_boat, train_station, forest_night, city_night, warm_memory, night_quiet

শুধু নিচের JSON অবজেক্ট ফেরত দাও:
{
  "narratorGender": "male",
  "narratorName": "মূল কথকের নাম (না থাকলে খালি রাখো)",
  "characters": [{"label": "চরিত্রের নাম", "role": "female_1"}],
  "lines": [{"i": 4, "speaker": "চরিত্রের নাম", "role": "female_1", "mood": "rain_storm"}]
}

সংলাপ তালিকা:
${compactTurns.join("\n")}`;

    const out = await callDirectorJson(prompt, keys);
    if (!out) continue;
    aiSuccess = true;

    if (bIdx === 0 && (out.narratorGender === "male" || out.narratorGender === "female")) {
      detectedGender = out.narratorGender;
    }
    if (bIdx === 0 && typeof out.narratorName === "string") {
      narratorName = normalizeLabel(out.narratorName);
    }

    if (Array.isArray(out.characters)) {
      for (const c of out.characters) {
        if (!c?.label || !c?.role) continue;
        const lbl = normalizeLabel(c.label);
        if (VALID_SPEAKER_ROLES.has(c.role) && !characterRoleMap.has(lbl)) {
          characterRoleMap.set(lbl, c.role as SpeakerRole);
        }
      }
    }

    if (Array.isArray(out.lines)) {
      for (const line of out.lines) {
        if (line && Number.isInteger(line.i)) {
          lineAnnotations.set(line.i, line);
        }
      }
    }
  }

  // Final authoritative narrator voice! (NEVER let "love" force female on a male protagonist!)
  const finalNarratorVoice: NarratorVoiceId =
    manualNarrator ||
    getRecommendedVoiceForStory(rawContent, category, detectedGender);

  // Deduplicate character roles so no two distinct named characters share the exact same voice
  const usedRolesByGender = {
    male: new Set<SpeakerRole>(),
    female: new Set<SpeakerRole>(),
  };
  const resolvedCharRole = new Map<string, SpeakerRole>();
  for (const [label, role] of characterRoleMap.entries()) {
    if (label === "কথক" || (narratorName && label === narratorName)) {
      resolvedCharRole.set(label, "narrator");
    } else {
      resolvedCharRole.set(label, pickUniqueRoleForCharacter(role, usedRolesByGender));
    }
  }

  const finalSegments = segments.map((seg) => {
    if (!seg.isDialogue) {
      return {
        ...seg,
        speakerRole: "narrator" as SpeakerRole,
        speakerLabel: narratorName ? `কথক (${narratorName})` : "কথক",
        voice: finalNarratorVoice,
      };
    }

    const ann = lineAnnotations.get(seg.index);
    if (!ann) {
      return {
        ...seg,
        voice: resolveCastVoice(seg.speakerRole, finalNarratorVoice),
      };
    }

    const label = normalizeLabel(ann.speaker || seg.speakerLabel);
    let role: SpeakerRole = seg.speakerRole;

    if (label === "কথক" || (narratorName && label === narratorName)) {
      role = "narrator";
    } else if (resolvedCharRole.has(label)) {
      role = resolvedCharRole.get(label)!;
    } else if (ann.role && VALID_SPEAKER_ROLES.has(ann.role)) {
      role = pickUniqueRoleForCharacter(ann.role as SpeakerRole, usedRolesByGender);
      resolvedCharRole.set(label, role);
    }

    const mood =
      ann.mood && VALID_SCENE_MOODS.has(ann.mood)
        ? (ann.mood as SceneMood)
        : seg.sceneMood;

    return {
      ...seg,
      speakerRole: role,
      speakerLabel: label || seg.speakerLabel,
      voice: resolveCastVoice(role, finalNarratorVoice),
      sceneMood: mood,
    };
  });

  return {
    segments: finalSegments,
    narratorVoice: finalNarratorVoice,
    narratorGender: detectedGender,
    aiDirected: aiSuccess,
  };
}

function isSeriesScriptFresh(
  stored: Record<string, unknown> | undefined,
  meta: { updated_at?: string; is_series?: boolean; current_episode?: number } | null
): boolean {
  if (!meta) return true;
  if (!meta.is_series) return true;
  const storedEp = Number(stored?.currentEpisode ?? 0);
  const liveEp = Number(meta.current_episode ?? 0);
  if (liveEp > 0 && storedEp > 0 && liveEp !== storedEp) return false;
  const storedTs = stored?.sourceUpdatedAt ? Date.parse(String(stored.sourceUpdatedAt)) : 0;
  const liveTs = meta.updated_at ? Date.parse(meta.updated_at) : 0;
  if (storedTs > 0 && liveTs > 0 && Math.abs(liveTs - storedTs) > 2000) return false;
  return Boolean(stored?.sourceUpdatedAt);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const reqNarrator = (req.nextUrl.searchParams.get("narrator") || "").trim();
    const rawVersion = (req.nextUrl.searchParams.get("v") || "7").trim();
    const version = rawVersion === "3" || rawVersion === "7" ? rawVersion : "7";
    const wantsFresh = req.nextUrl.searchParams.get("fresh") === "1";
    const bypassCache = wantsFresh ? await isAuthorizedInternalRequest(req) : false;
    const blobNarratorKey = reqNarrator || "default";
    const cacheKey = `${version}::${slug}::${blobNarratorKey}`;
    const supabase = getSupabaseClient();

    if (!bypassCache) {
      // Lightweight freshness check ensures multi-episode series auto-refresh on new episodes
      const { data: meta } = await supabase
        .from("zubro_books")
        .select("updated_at, is_series, current_episode")
        .eq("slug", slug)
        .eq("is_published", true)
        .eq("is_archived", false)
        .maybeSingle();

      const seriesMode = Boolean(meta?.is_series);
      const cacheHeader = seriesMode
        ? "public, max-age=60, s-maxage=300, stale-while-revalidate=86400"
        : "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000";

      const hit = scriptCache.get(cacheKey);
      if (
        hit &&
        hit.expiresAt > Date.now() &&
        hit.payload.book?.audioPreGenerated &&
        isSeriesScriptFresh(hit.payload.book, meta)
      ) {
        return NextResponse.json(hit.payload, {
          status: 200,
          headers: {
            "Cache-Control": cacheHeader,
            "X-Zubro-Script-Cache": "MEM",
          },
        });
      }

      // Check Permanent Supabase Storage Pre-Generated Script (0 Gemini API calls!)
      const storedScript = await getPreStoredScript(slug, blobNarratorKey);
      if (storedScript && isSeriesScriptFresh(storedScript.book, meta)) {
        const storedReady = Boolean(storedScript.book?.audioPreGenerated);
        if (storedReady) {
          scriptCache.set(cacheKey, {
            expiresAt: Date.now() + (seriesMode ? 15 * 60 * 1000 : 6 * 60 * 60 * 1000),
            payload: storedScript,
          });
        }
        return NextResponse.json(storedScript, {
          status: 200,
          headers: {
            "Cache-Control": storedReady ? cacheHeader : "public, max-age=15, s-maxage=15",
            "X-Zubro-Script-Cache": "STORAGE",
          },
        });
      }
    }

    const { data: book, error } = await supabase
      .from("zubro_books")
      .select(
        "slug, title, subtitle, category, category_label, cover_image_url, reading_time_minutes, is_series, current_episode, updated_at, content, published_at"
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
    const initialNarrator: NarratorVoiceId = VALID_NARRATOR_VOICES.has(reqNarrator)
      ? (reqNarrator as NarratorVoiceId)
      : getRecommendedVoiceForStory(book.content || "", book.category || "");

    const baseSegments = splitStoryIntoRadioSegments(
      book.content || "",
      book.title || "",
      isSeries,
      book.category || "",
      initialNarrator
    );

    const directed = await directFullStory(
      baseSegments,
      book.content || "",
      book.title || "",
      book.category || "",
      reqNarrator
    );

    // Hydrate any already-stored Supabase Storage MP3/WAV URLs automatically
    const inv = await listPreStoredForSlug(slug);
    let hydratedCount = 0;
    const hydratedSegments = directed.segments.map((s) => {
      const mp3Path = makeAudioBlobPath(slug, s.index, s.voice, "mp3");
      const wavPath = makeAudioBlobPath(slug, s.index, s.voice, "wav");
      const foundUrl = inv.urlMap[mp3Path] || inv.urlMap[wavPath];
      if (foundUrl) {
        hydratedCount++;
        return { ...s, audioUrl: foundUrl };
      }
      return s;
    });
    const allPreGenerated =
      hydratedSegments.length > 0 && hydratedCount === hydratedSegments.length;

    const cast = buildCastList(hydratedSegments);
    const payload = {
      ok: true as const,
      aiDirected: directed.aiDirected,
      narratorGender: directed.narratorGender,
      book: {
        slug: book.slug,
        title: book.title,
        subtitle: book.subtitle,
        category: book.category,
        category_label: book.category_label,
        cover_image_url: book.cover_image_url,
        reading_time_minutes: book.reading_time_minutes,
        recommendedVoice: directed.narratorVoice,
        totalSegments: hydratedSegments.length,
        currentEpisode: book.current_episode ?? 0,
        sourceUpdatedAt: book.updated_at || null,
        audioPreGenerated: allPreGenerated,
      },
      cast,
      segments: hydratedSegments,
    };

    if (scriptCache.size >= 30) {
      const oldest = scriptCache.keys().next().value;
      if (oldest) scriptCache.delete(oldest);
    }
    if (allPreGenerated) {
      scriptCache.set(cacheKey, {
        expiresAt: Date.now() + (isSeries ? 15 * 60 * 1000 : 6 * 60 * 60 * 1000),
        payload,
      });
    }

    const doneCacheHeader = isSeries
      ? "public, max-age=60, s-maxage=300, stale-while-revalidate=86400"
      : "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000";

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        // Short CDN TTL if audio is still being pre-generated; longer CDN cache once all MP3s are linked!
        "Cache-Control": allPreGenerated
          ? doneCacheHeader
          : "public, max-age=15, s-maxage=15",
        "X-Zubro-Script-Cache": allPreGenerated ? "HYDRATED" : "GEN",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to prepare radio drama script" },
      { status: 500 }
    );
  }
}
