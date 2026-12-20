import { parseStoryIntoChapters } from "./chapters";

export type RadioVoiceId =
  | "Charon"
  | "Orus"
  | "Enceladus"
  | "Puck"
  | "Fenrir"
  | "Aoede"
  | "Kore"
  | "Leda"
  | "Despina";

export type NarratorVoiceId = "Charon" | "Orus" | "Aoede";

export type SpeakerRole =
  | "narrator"
  | "male_1"
  | "male_2"
  | "elder_male"
  | "female_1"
  | "female_2"
  | "elder_female"
  | "ghost";

export type SceneMood =
  | "rain_storm"
  | "horror_eerie"
  | "river_boat"
  | "train_station"
  | "forest_night"
  | "city_night"
  | "warm_memory"
  | "night_quiet";

export type RadioGenre =
  | "all"
  | "horror"
  | "love"
  | "thriller"
  | "masterpiece"
  | "series";

export interface RadioVoiceOption {
  id: NarratorVoiceId;
  name: string;
  role: string;
}

export interface CastVoiceProfile {
  id: RadioVoiceId;
  name: string;
  gender: "male" | "female";
  tone: string;
}

export const RADIO_VOICES: RadioVoiceOption[] = [
  { id: "Charon", name: "রাফসান", role: "গভীর কণ্ঠ · হরর ও রহস্য" },
  { id: "Orus", name: "আবির", role: "ভরাট কণ্ঠ · মাস্টারপিস" },
  { id: "Aoede", name: "মায়া", role: "কোমল কণ্ঠ · প্রেম ও আবেগ" },
];

export const ALL_CAST_VOICES: Record<RadioVoiceId, CastVoiceProfile> = {
  Charon: { id: "Charon", name: "রাফসান", gender: "male", tone: "গভীর কথক" },
  Orus: { id: "Orus", name: "আবির", gender: "male", tone: "ভরাট পুরুষ" },
  Enceladus: { id: "Enceladus", name: "তানভীর", gender: "male", tone: "অন্তরঙ্গ / ফিসফিস" },
  Puck: { id: "Puck", name: "ফাহিম", gender: "male", tone: "তরুণ পুরুষ" },
  Fenrir: { id: "Fenrir", name: "রশিদ সাহেব", gender: "male", tone: "ভারী / বয়স্ক" },
  Aoede: { id: "Aoede", name: "মায়া", gender: "female", tone: "কোমল নারী" },
  Kore: { id: "Kore", name: "রিয়া", gender: "female", tone: "স্পষ্ট নারী" },
  Leda: { id: "Leda", name: "নীলু", gender: "female", tone: "শান্ত / মায়াবী নারী" },
  Despina: { id: "Despina", name: "তিথি", gender: "female", tone: "প্রাণবন্ত তরুণী" },
};

export const SCENE_MOOD_META: Record<
  SceneMood,
  { label: string; shortLabel: string; colorClass: string }
> = {
  rain_storm: {
    label: "বৃষ্টি ও বজ্রপাত",
    shortLabel: "বৃষ্টি",
    colorClass: "text-[#8CC2E8] border-[#34546B] bg-[#16232E]",
  },
  horror_eerie: {
    label: "ভুতুড়ে পরিবেশ",
    shortLabel: "ভুতুড়ে",
    colorClass: "text-[#E88C84] border-[#66312D] bg-[#291514]",
  },
  river_boat: {
    label: "নদী ও ঢেউ",
    shortLabel: "নদী",
    colorClass: "text-[#7DC8C0] border-[#2C5652] bg-[#132422]",
  },
  train_station: {
    label: "দূরের ট্রেন",
    shortLabel: "ট্রেন",
    colorClass: "text-[#D9B675] border-[#5D4B28] bg-[#261F13]",
  },
  forest_night: {
    label: "নিঝুম রাত ও বন",
    shortLabel: "নিঝুম বন",
    colorClass: "text-[#9DC491] border-[#375231] bg-[#162214]",
  },
  city_night: {
    label: "রাতের শহর",
    shortLabel: "শহর",
    colorClass: "text-[#B6B8D6] border-[#434563] bg-[#1B1C28]",
  },
  warm_memory: {
    label: "স্মৃতি ও নীরবতা",
    shortLabel: "স্মৃতি",
    colorClass: "text-[#E6BA95] border-[#634832] bg-[#261C14]",
  },
  night_quiet: {
    label: "নিস্তব্ধ রাত",
    shortLabel: "নিঝুম রাত",
    colorClass: "text-[#C8BCAE] border-[#453B31] bg-[#201C18]",
  },
};

export const RADIO_GENRES: { id: RadioGenre; label: string }[] = [
  { id: "all", label: "সব গল্প" },
  { id: "horror", label: "রাতের হরর" },
  { id: "love", label: "প্রেম ও সংসার" },
  { id: "thriller", label: "রহস্য থ্রিলার" },
  { id: "masterpiece", label: "মাস্টারপিস" },
  { id: "series", label: "ধারাবাহিক" },
];

export const VALID_RADIO_VOICES = new Set<string>(Object.keys(ALL_CAST_VOICES));
export const VALID_NARRATOR_VOICES = new Set<string>(
  RADIO_VOICES.map((v) => v.id)
);
export const VALID_SCENE_MOODS = new Set<string>(Object.keys(SCENE_MOOD_META));
export const VALID_SPEAKER_ROLES = new Set<string>([
  "narrator",
  "male_1",
  "male_2",
  "elder_male",
  "female_1",
  "female_2",
  "elder_female",
  "ghost",
]);

export function getRecommendedVoice(category?: string): NarratorVoiceId {
  if (category === "horror") return "Charon";
  if (category === "love") return "Aoede";
  return "Orus";
}

/**
 * Guarantees every character voice sounds unmistakably distinct from the active narrator!
 */
export function resolveCastVoice(
  role: SpeakerRole,
  narratorVoice: NarratorVoiceId
): RadioVoiceId {
  if (role === "narrator") return narratorVoice;
  switch (role) {
    case "male_1":
      return narratorVoice === "Orus" ? "Puck" : "Puck";
    case "male_2":
      return narratorVoice === "Charon" ? "Orus" : "Enceladus";
    case "elder_male":
      return "Fenrir";
    case "female_1":
      return narratorVoice === "Aoede" ? "Kore" : "Aoede";
    case "female_2":
      return narratorVoice === "Aoede" ? "Despina" : "Kore";
    case "elder_female":
      return "Leda";
    case "ghost":
      return "Enceladus";
    default:
      return narratorVoice === "Orus" ? "Puck" : "Orus";
  }
}

export interface RadioSegment {
  index: number;
  chapterTitle: string;
  text: string;
  isDialogue: boolean;
  speakerRole: SpeakerRole;
  speakerLabel: string;
  voice: RadioVoiceId;
  sceneMood: SceneMood;
}

export interface RadioCastMember {
  role: SpeakerRole;
  label: string;
  voice: RadioVoiceId;
  voiceName: string;
}

/**
 * Scores a Bengali passage against authentic sensory clues to auto-pick the exact background soundscape.
 */
export function detectSceneMoodFromText(
  text: string,
  category = "",
  fallbackMood?: SceneMood
): SceneMood {
  const s = String(text || "");
  const scores: Record<SceneMood, number> = {
    rain_storm: 0,
    horror_eerie: 0,
    river_boat: 0,
    train_station: 0,
    forest_night: 0,
    city_night: 0,
    warm_memory: 0,
    night_quiet: 0,
  };

  const addMatches = (mood: SceneMood, re: RegExp, weight: number) => {
    const m = s.match(re);
    if (m) scores[mood] += m.length * weight;
  };

  addMatches(
    "rain_storm",
    /বৃষ্টি|বাদল|বর্ষা|বজ্র|বিদ্যুৎ|ঝড়|ঝড়|টিনের চাল|ভেজা|সাঁতসেঁতে|আকাশ কালো|মেঘ|টুপটাপ|পানি পড়|বন্যার/g,
    3
  );
  addMatches(
    "horror_eerie",
    /ভুত|ভূত|আত্মা|অশরীরী|ছায়া|ছায়া|অন্ধকার|কবর|মৃত|মরা|রক্ত|আর্তনাদ|ফিসফিস|ভয়|ভয়|আতঙ্ক|অভিশপ্ত|চমকে|কাঁপ|নিঃশ্বাস|হাহাকার|অলৌকিক|রহস্যময়|হিমশীতল|গা ছমছম|পায়ের শব্দ|পায়ের শব্দ|নক|আয়না|আয়না|রুমাল|ঘ্রাণ|বিচিত্র|কুয়াশার ভেতর|অদৃশ্য/g,
    2.6
  );
  addMatches(
    "river_boat",
    /নদী|নৌকা|মাঝি|ঘাট|হাওর|জোয়ার|জোয়ার|ভাটা|স্রোত|ঢেউ|লঞ্চ|স্টিমার|পদ্মা|মেঘনা|কীর্তনখোলা|পানি|খাঁড়ি|খাড়ি|নোনা জল|সমুদ্র|চর|ডোবা|পুকুর|বৈঠা/g,
    2.8
  );
  addMatches(
    "train_station",
    /ট্রেন|রেল|স্টেশন|প্ল্যাটফর্ম|লাইন|ইঞ্জিন|হুইসেল|বগি|রেলগাড়ি|রেলগাড়ি|গুদাম|টিকেট|যাত্রী/g,
    3
  );
  addMatches(
    "forest_night",
    /বন|জঙ্গল|মধুপুর|সুন্দরবন|শালবন|গাছ|পাতা|ঝিঁঝি|ঝিঝি|চা-বাগান|চা বাগান|টিলা|পাহাড়|পাহাড়|গ্রাম|মেঠোপথ|বাঁশঝাড়|বাঁশঝাড়|কুয়াশা|কুয়াশা|মাঠ/g,
    2.2
  );
  addMatches(
    "city_night",
    /ঢাকা|বাস|রিকশা|রাস্তা|গলি|ফ্ল্যাট|ছাদ|অফিস|ল্যাপটপ|ফোন|শহর|বাজার|হাসপাতাল|অ্যাপার্টমেন্ট|সিঁড়ি|সিঁড়ি|লিফট|কারেন্ট|ট্রাফিক|গাড়ি|গাড়ি|জ্যাম/g,
    1.8
  );
  addMatches(
    "warm_memory",
    /ভালোবাসা|স্মৃতি|চিঠি|চুমু|চা|কাপ|বই|লাইব্রেরি|কবিতা|সন্ধ্যা|দুপুর|রোদ|হাসি|কান্না|মন খারাপ|ভালোবাসি|সংসার|আবেগ|স্বপ্ন|কফি|গান|রুম/g,
    1.9
  );
  addMatches("night_quiet", /রাত|মধ্যরাত|নিস্তব্ধ|নিঝুম|নীরব|চুপ|ঘুম|জানালা|চাঁদ/g, 1.3);

  let bestMood: SceneMood | null = null;
  let bestScore = 0;
  for (const [mood, val] of Object.entries(scores) as [SceneMood, number][]) {
    if (val > bestScore) {
      bestScore = val;
      bestMood = mood;
    }
  }

  // Sticky hysteresis: keep previous scene atmosphere across short dialogue turns
  if (bestMood && bestScore >= 2.2) return bestMood;
  if (fallbackMood) return fallbackMood;

  if (category === "horror") return "horror_eerie";
  if (category === "love") return "warm_memory";
  if (category === "thriller") return "night_quiet";
  return "night_quiet";
}

function heuristicCharacterForContext(
  prevNarrator: string,
  quoteText: string,
  alternateIdx: number,
  narratorVoice: NarratorVoiceId
): { role: SpeakerRole; label: string } {
  const ctx = `${prevNarrator} ${quoteText}`;

  if (/ফিসফিস|অদৃশ্য|রেডিও.*কণ্ঠ|হুনুইন|আয়না|ভুত|ভূত|মৃত কণ্ঠ|কেউ যেন বল/.test(ctx)) {
    return { role: "ghost", label: "অদৃশ্য কণ্ঠ" };
  }
  if (/চাচি|খালা|মা\b|মামী|মামি|দাদী|দাদি|নানী|নানি|ঠাকুমা|দিদিমা|বৃদ্ধা|শাশুড়ি|মহিলা/.test(prevNarrator)) {
    return { role: "elder_female", label: "বয়স্ক নারী চরিত্র" };
  }
  if (/মাস্টার|বাবা\b|দাদু|দাদা|নানা|চাচা|মামা|খালু|সাহেব|বৃদ্ধ|বুড়ো|বুড়ো|দারোয়ান|পুলিশ|ডাক্তার|ওসি|ইন্সপেক্টর|ম্যানেজার/.test(prevNarrator)) {
    return { role: "elder_male", label: "বয়স্ক পুরুষ চরিত্র" };
  }
  if (/মেয়ে|মেয়ে|স্ত্রী|বউ|আপা|দিদি|বোন|বান্ধবী|প্রেমিকা|রিয়া|মায়া|নীলু|তিথি|অনন্যা|সুমাইয়া|তানহা|ফারজানা|রুনা|শায়লা|সে\s+মৃদু/.test(prevNarrator)) {
    return { role: "female_1", label: "নারী চরিত্র" };
  }
  if (/আমি\s+.*(বললাম|জিজ্ঞেস|উত্তর|ডাকলাম|হাস|কাঁদ)/.test(prevNarrator)) {
    // First-person speaker uses a distinct voice from narrator when narrator is male
    return narratorVoice === "Aoede"
      ? { role: "female_2", label: "কথকের সংলাপ" }
      : { role: "male_1", label: "কথকের সংলাপ" };
  }
  if (/(ছেলে|ভাই|বন্ধু|স্বামী|নিলয়|রাশেদ|তানভীর|ফাহিম|আরিফ|রাহাত|সাকিব|ইমরান|কবির|মইন|রফিক|জামাল|করিম|সজল)\s*(বলল|বললেন|জিজ্ঞেস|উত্তর|ডাকল)/.test(prevNarrator)) {
    return { role: "male_2", label: "পুরুষ চরিত্র" };
  }
  // Unattributed alternating dialogue (e.g. husband & wife back-and-forth)
  return alternateIdx % 2 === 0
    ? { role: "male_1", label: "চরিত্র ১" }
    : { role: "female_1", label: "চরিত্র ২" };
}

function normalizeForHumanNarration(text: string): string {
  return String(text || "")
    .replace(/[“”"]/g, " ")
    .replace(/—/g, "... ")
    .replace(/={2,}/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Deterministic Audio Drama Splitter:
 * Breaks a story cleanly into Narrator chunks and quoted Character Dialogue turns,
 * keeping segment indices 100% consistent between /api/radio/book/[slug] and /api/radio/tts!
 */
export function splitStoryIntoRadioSegments(
  rawContent: string,
  title = "",
  isSeries = false,
  category = "",
  narratorVoiceOverride?: NarratorVoiceId
): RadioSegment[] {
  const narratorVoice = narratorVoiceOverride || getRecommendedVoice(category);
  const chapters = parseStoryIntoChapters(rawContent, isSeries);
  const segments: RadioSegment[] = [];
  const NARR_MAX = 380;
  let currentMood: SceneMood = detectSceneMoodFromText(title, category);
  let dialogueAltCounter = 0;

  if (title.trim()) {
    const cleanTitle = title.replace(/[*#]/g, "").trim();
    segments.push({
      index: 0,
      chapterTitle: "ভূমিকা",
      text: `${cleanTitle}... শুনছেন জুব্রো রাতের গল্পের রেডিও।`,
      isDialogue: false,
      speakerRole: "narrator",
      speakerLabel: "কথক",
      voice: narratorVoice,
      sceneMood: currentMood,
    });
  }

  for (const ch of chapters) {
    let narrBuffer = chapters.length > 1 ? `${ch.ordinalTitle}। ` : "";
    let lastNarratorSnippet = "";

    const flushNarrator = () => {
      const cleaned = normalizeForHumanNarration(narrBuffer);
      if (!cleaned) {
        narrBuffer = "";
        return;
      }
      currentMood = detectSceneMoodFromText(cleaned, category, currentMood);
      lastNarratorSnippet = cleaned.slice(-140);
      segments.push({
        index: segments.length,
        chapterTitle: ch.ordinalTitle,
        text: cleaned,
        isDialogue: false,
        speakerRole: "narrator",
        speakerLabel: "কথক",
        voice: narratorVoice,
        sceneMood: currentMood,
      });
      narrBuffer = "";
    };

    const appendNarratorText = (piece: string) => {
      const cleanPiece = piece
        .replace(/[*#`]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanPiece) return;

      const sentenceParts = cleanPiece
        .split(/(?<=[।?!…])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      for (const s of sentenceParts) {
        if (s.length <= NARR_MAX) {
          const candidate = narrBuffer ? `${narrBuffer} ${s}` : s;
          if (candidate.length > NARR_MAX && narrBuffer.trim().length > 60) {
            flushNarrator();
            narrBuffer = s;
          } else {
            narrBuffer = candidate;
          }
        } else {
          const clauses = s.split(/(?<=[,—;:])\s+/).filter(Boolean);
          for (const c of clauses) {
            const candidate = narrBuffer ? `${narrBuffer} ${c}` : c;
            if (candidate.length > NARR_MAX && narrBuffer.trim().length > 60) {
              flushNarrator();
              narrBuffer = c;
            } else {
              narrBuffer = candidate;
            }
          }
        }
      }
    };

    for (const rawPara of ch.paragraphs) {
      const cleanPara = rawPara
        .replace(/[*#`]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanPara) continue;

      // Update scene mood as paragraph begins
      currentMood = detectSceneMoodFromText(cleanPara, category, currentMood);

      // Extract quoted dialogue segments (supports straight "..." and curly “...”)
      const quoteRegex = /[“"]([^“”"]{4,420})[”"]/g;
      let cursor = 0;
      let foundAnyQuote = false;
      let match: RegExpExecArray | null;

      while ((match = quoteRegex.exec(cleanPara)) !== null) {
        const before = cleanPara.slice(cursor, match.index).trim();
        const quoteRaw = match[1].trim();
        cursor = quoteRegex.lastIndex;

        // Ignore tiny 1-word non-dialogue references like 'চাচি' or single titles
        const wordCount = quoteRaw.split(/\s+/).filter(Boolean).length;
        const looksLikeSpeech =
          wordCount >= 2 || /[?!।…]/.test(quoteRaw);

        if (!looksLikeSpeech) {
          appendNarratorText(cleanPara.slice(match.index - before.length, cursor));
          continue;
        }

        foundAnyQuote = true;
        if (before) {
          appendNarratorText(before);
        }
        flushNarrator();

        const cleanedQuote = normalizeForHumanNarration(quoteRaw);
        if (!cleanedQuote) continue;

        const hint = heuristicCharacterForContext(
          lastNarratorSnippet || before,
          cleanedQuote,
          dialogueAltCounter++,
          narratorVoice
        );

        currentMood = detectSceneMoodFromText(cleanedQuote, category, currentMood);

        segments.push({
          index: segments.length,
          chapterTitle: ch.ordinalTitle,
          text: cleanedQuote,
          isDialogue: true,
          speakerRole: hint.role,
          speakerLabel: hint.label,
          voice: resolveCastVoice(hint.role, narratorVoice),
          sceneMood: currentMood,
        });
      }

      if (!foundAnyQuote) {
        appendNarratorText(cleanPara);
      } else if (cursor < cleanPara.length) {
        const tail = cleanPara.slice(cursor).trim();
        if (tail) appendNarratorText(tail);
      }
    }

    flushNarrator();
  }

  return segments;
}

export function buildCastList(segments: RadioSegment[]): RadioCastMember[] {
  const seen = new Map<string, RadioCastMember>();
  for (const s of segments) {
    const key = `${s.speakerRole}::${s.speakerLabel}::${s.voice}`;
    if (!seen.has(key)) {
      seen.set(key, {
        role: s.speakerRole,
        label: s.speakerLabel,
        voice: s.voice,
        voiceName: ALL_CAST_VOICES[s.voice]?.name || s.voice,
      });
    }
  }
  return Array.from(seen.values()).slice(0, 8);
}
