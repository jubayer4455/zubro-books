import { parseStoryIntoChapters } from "./chapters";

export type RadioVoiceId = "Charon" | "Orus" | "Aoede";
export type RadioGenre =
  | "all"
  | "horror"
  | "love"
  | "thriller"
  | "masterpiece"
  | "series";

export interface RadioVoiceOption {
  id: RadioVoiceId;
  name: string;
  role: string;
}

export const RADIO_VOICES: RadioVoiceOption[] = [
  { id: "Charon", name: "রাফসান", role: "গভীর কণ্ঠ · হরর ও রহস্য" },
  { id: "Orus", name: "আবির", role: "ভরাট কণ্ঠ · মাস্টারপিস" },
  { id: "Aoede", name: "মায়া", role: "কোমল কণ্ঠ · প্রেম ও আবেগ" },
];

export const RADIO_GENRES: { id: RadioGenre; label: string }[] = [
  { id: "all", label: "সব গল্প" },
  { id: "horror", label: "রাতের হরর" },
  { id: "love", label: "প্রেম ও সংসার" },
  { id: "thriller", label: "রহস্য থ্রিলার" },
  { id: "masterpiece", label: "মাস্টারপিস" },
  { id: "series", label: "ধারাবাহিক" },
];

export const VALID_RADIO_VOICES = new Set<string>(
  RADIO_VOICES.map((v) => v.id)
);

export function getRecommendedVoice(category?: string): RadioVoiceId {
  if (category === "horror") return "Charon";
  if (category === "love") return "Aoede";
  return "Orus";
}

export interface RadioSegment {
  index: number;
  chapterTitle: string;
  text: string;
}

/**
 * Splits a full Bengali story into smooth, natural radio narration chunks (~260–400 chars)
 * strictly along sentence/paragraph boundaries so the narrator never cuts mid-thought.
 */
export function splitStoryIntoRadioSegments(
  rawContent: string,
  title = "",
  isSeries = false
): RadioSegment[] {
  const chapters = parseStoryIntoChapters(rawContent, isSeries);
  const segments: RadioSegment[] = [];
  const TARGET_MIN = 180;
  const TARGET_MAX = 410;

  if (title.trim()) {
    const cleanTitle = title.replace(/[*#]/g, "").trim();
    const introText = chapters.length > 1
      ? `${cleanTitle}... শুনছেন রাতের গল্পের রেডিও।`
      : `${cleanTitle}... শুনছেন রাতের গল্পের রেডিও।`;
    segments.push({
      index: 0,
      chapterTitle: "ভূমিকা",
      text: introText,
    });
  }

  for (const ch of chapters) {
    const chapterHeading =
      chapters.length > 1 ? `${ch.ordinalTitle}। ` : "";

    // Break paragraphs into sentence units keeping Bengali danda, ?, !, and line breaks
    const rawUnits: string[] = [];
    for (let pIdx = 0; pIdx < ch.paragraphs.length; pIdx++) {
      const cleanPara = ch.paragraphs[pIdx]
        .replace(/[*#`]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanPara) continue;

      const sentenceParts = cleanPara
        .split(/(?<=[।?!…])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      for (const s of sentenceParts) {
        if (s.length <= TARGET_MAX) {
          rawUnits.push(s);
        } else {
          // Very long sentence: break gracefully at commas/dashes
          const clauses = s.split(/(?<=[,—;:])\s+/).filter(Boolean);
          let acc = "";
          for (const c of clauses) {
            if ((acc + " " + c).trim().length > TARGET_MAX && acc) {
              rawUnits.push(acc.trim());
              acc = c;
            } else {
              acc = acc ? `${acc} ${c}` : c;
            }
          }
          if (acc.trim()) rawUnits.push(acc.trim());
        }
      }
    }

    let buffer = chapterHeading;
    for (const unit of rawUnits) {
      const candidate = buffer ? `${buffer} ${unit}` : unit;
      if (candidate.length > TARGET_MAX && buffer.trim().length >= TARGET_MIN) {
        segments.push({
          index: segments.length,
          chapterTitle: ch.ordinalTitle,
          text: normalizeForHumanNarration(buffer),
        });
        buffer = unit;
      } else {
        buffer = candidate;
      }
    }

    if (buffer.trim()) {
      segments.push({
        index: segments.length,
        chapterTitle: ch.ordinalTitle,
        text: normalizeForHumanNarration(buffer),
      });
    }
  }

  return segments;
}

/**
 * Adds gentle, natural punctuation cadence for human-like Bengali voice pacing.
 */
function normalizeForHumanNarration(text: string): string {
  return String(text || "")
    .replace(/[“”"]/g, " ")
    .replace(/—/g, "... ")
    .replace(/={2,}/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}
