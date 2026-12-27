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
  | "ghost"
  | "female_ghost";

export type SceneMood =
  | "rain_storm"
  | "horror_eerie"
  | "river_boat"
  | "train_station"
  | "forest_night"
  | "city_night"
  | "warm_memory"
  | "night_quiet";

export type SfxType =
  | "door_knock"
  | "door_creak"
  | "thunder_clap"
  | "footsteps"
  | "phone_ring"
  | "radio_static"
  | "bell_chime"
  | "heartbeat"
  | "page_turn"
  | "wind_gust";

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

export const SFX_META: Record<SfxType, string> = {
  door_knock: "দরজায় নক",
  door_creak: "দরজা খোলার শব্দ",
  thunder_clap: "বজ্রপাত",
  footsteps: "পায়ের শব্দ",
  phone_ring: "ফোন বাজছে",
  radio_static: "রেডিও ঝিরঝির",
  bell_chime: "ঘণ্টা ধ্বনি",
  heartbeat: "হৃদস্পন্দন",
  page_turn: "পাতা উল্টানো",
  wind_gust: "দমকা হাওয়া",
};

export const SCENE_MOOD_META: Record<
  SceneMood,
  { label: string; shortLabel: string; colorClass: string; pace: number }
> = {
  rain_storm: {
    label: "বৃষ্টি ও বজ্রপাত",
    shortLabel: "বৃষ্টি",
    colorClass: "text-[#8CC2E8] border-[#34546B] bg-[#16232E]",
    pace: 0.97,
  },
  horror_eerie: {
    label: "ভুতুড়ে পরিবেশ",
    shortLabel: "ভুতুড়ে",
    colorClass: "text-[#E88C84] border-[#66312D] bg-[#291514]",
    pace: 0.95,
  },
  river_boat: {
    label: "নদী ও ঢেউ",
    shortLabel: "নদী",
    colorClass: "text-[#7DC8C0] border-[#2C5652] bg-[#132422]",
    pace: 0.98,
  },
  train_station: {
    label: "দূরের ট্রেন",
    shortLabel: "ট্রেন",
    colorClass: "text-[#D9B675] border-[#5D4B28] bg-[#261F13]",
    pace: 1.0,
  },
  forest_night: {
    label: "নিঝুম রাত ও বন",
    shortLabel: "নিঝুম বন",
    colorClass: "text-[#9DC491] border-[#375231] bg-[#162214]",
    pace: 0.96,
  },
  city_night: {
    label: "রাতের শহর",
    shortLabel: "শহর",
    colorClass: "text-[#B6B8D6] border-[#434563] bg-[#1B1C28]",
    pace: 1.0,
  },
  warm_memory: {
    label: "স্মৃতি ও নীরবতা",
    shortLabel: "স্মৃতি",
    colorClass: "text-[#E6BA95] border-[#634832] bg-[#261C14]",
    pace: 0.96,
  },
  night_quiet: {
    label: "নিস্তব্ধ রাত",
    shortLabel: "নিঝুম রাত",
    colorClass: "text-[#C8BCAE] border-[#453B31] bg-[#201C18]",
    pace: 0.97,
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
  "female_ghost",
]);

export function getRecommendedVoice(category?: string): NarratorVoiceId {
  if (category === "horror") return "Charon";
  if (category === "love") return "Aoede";
  return "Orus";
}

/**
 * Detects the true gender of a first-person narrator ("আমি") directly from story text
 * so a husband-narrated love story ("নীলু আমার স্ত্রী") NEVER gets a female narrator!
 */
export function detectStoryNarratorGender(
  rawContent: string,
  category = ""
): "male" | "female" {
  const sample = String(rawContent || "").slice(0, 6000);
  let maleScore = 0;
  let femaleScore = 0;

  // Explicit marital / relational cues for "আমি"
  const mWife = sample.match(/আমার\s+(স্ত্রী|বউ|গিন্নি|সহধর্মিণী|প্রেমিকা|গার্লফ্রেন্ড)|আমি\s+তার\s+স্বামী|স্ত্রীকে|বউকে|বউয়ের|স্ত্রীর/g);
  if (mWife) maleScore += mWife.length * 4;

  const fHusband = sample.match(/আমার\s+(স্বামী|বর|প্রেমিক|বয়ফ্রেন্ড)|আমি\s+তার\s+স্ত্রী|স্বামীকে|স্বামীর|বরের/g);
  if (fHusband) femaleScore += fHusband.length * 4;

  // Address cues toward "আমি"
  const mAddr = sample.match(/(বাবা|ভাই|দাদা|মামা|খোকন|সাহেব|স্যার)\s+[অ-হ]{2,12}[,\s]/g);
  if (mAddr) maleScore += Math.min(3, mAddr.length);

  const fAddr = sample.match(/(মা|বোন|আপা|দিদি|ম্যাডাম|ভাবী|ভাবি)\s+[অ-হ]{2,12}[,\s]/g);
  if (fAddr) femaleScore += Math.min(3, fAddr.length);

  if (maleScore > femaleScore && maleScore >= 2) return "male";
  if (femaleScore > maleScore && femaleScore >= 2) return "female";

  return category === "love" ? "female" : "male";
}

export function getRecommendedVoiceForStory(
  rawContent: string,
  category = "",
  genderOverride?: "male" | "female"
): NarratorVoiceId {
  const gender = genderOverride || detectStoryNarratorGender(rawContent, category);
  if (gender === "female") return "Aoede";
  if (category === "horror") return "Charon";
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
      return "Puck";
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
    case "female_ghost":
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
  rawSnippet: string;
  isDialogue: boolean;
  speakerRole: SpeakerRole;
  speakerLabel: string;
  voice: RadioVoiceId;
  sceneMood: SceneMood;
  sfxEvent?: SfxType;
  audioUrl?: string;
}

export interface RadioCastMember {
  role: SpeakerRole;
  label: string;
  voice: RadioVoiceId;
  voiceName: string;
}

/**
 * Detects subtle one-shot sound effects triggered by concrete physical actions in a story line.
 */
export function detectOneShotSfx(text: string): SfxType | undefined {
  const s = String(text || "");
  if (/দরজায়.*(নক|টোকা|কড়া)|কড়া নাড়|নক করল|টোকা দিল/.test(s)) return "door_knock";
  if (/দরজা.*(খুল|ক্যাঁচ|চড়ক|ভেজানো)|জানালা.*ক্যাঁচ/.test(s)) return "door_creak";
  if (/বজ্রপাত|বিদ্যুৎ চমক|বাজ পড়|গর্জে উঠ/.test(s)) return "thunder_clap";
  if (/পায়ের শব্দ|পায়ের শব্দ|খটখট|হেঁটে এল|পায়ে হেঁটে|সিঁড়ি দিয়ে/.test(s)) return "footsteps";
  if (/ফোন.*(বেজ|রিং)|কলিং বেল|মোবাইল.*বাজ/.test(s)) return "phone_ring";
  if (/রেডিও.*(ঝিরঝির|শব্দ|স্ট্যাটিক|ডায়াল|ফ্রিকোয়েন্সি|খচখচ)|ঝিরঝির শব্দ/.test(s)) return "radio_static";
  if (/ঘণ্টা.*বাজ|ঘড়ির.*ঘণ্টা|ঢং ঢং|টিকটিক/.test(s)) return "bell_chime";
  if (/বুক.*(ধড়ফড়|ধক|কাঁপ)|হৃদস্পন্দন|শ্বাস বন্ধ/.test(s)) return "heartbeat";
  if (/পাতা উল্ট|খাতা খুল|চিঠি.*(খুল|ভাঁজ)|লেজার খুল/.test(s)) return "page_turn";
  if (/দমকা হাওয়া|হঠাৎ বাতাস|ঝড়ো হাওয়া/.test(s)) return "wind_gust";
  return undefined;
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
    /ভুত|ভূত|আত্মা|অশরীরী|ছায়া|ছায়া|অন্ধকার|কবর|মৃত(?!্যু)|মরা|রক্ত(?!ারক্তি)|আর্তনাদ|ফিসফিস|ভয়|ভয়|আতঙ্ক|অভিশপ্ত|চমকে|কাঁপ|নিঃশ্বাস|হাহাকার|অলৌকিক|রহস্যময়|হিমশীতল|গা ছমছম|পায়ের শব্দ|পায়ের শব্দ|নক|আয়না|আয়না|রুমাল|ঘ্রাণ|কুয়াশার ভেতর|অদৃশ্য/g,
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
    /ঢাকা|বাস|রিকশা|রাস্তা|গলি|ফ্ল্যাট|ছাদ|অফিস|ল্যাপটপ|ফোন|শহর|বাজার|হাসপাতাল|অ্যাপার্টমেন্ট|সিঁড়ি|সিঁড়ি|লিফট|কারেন্ট|ট্রাফিক|গাড়ি|জ্যাম/g,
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

  // Prevent a stray domestic word ("রক্তারক্তি", "চমকে") from turning a romance/drama into a haunted scene!
  const minThreshold =
    bestMood === "horror_eerie" &&
    (category === "love" || category === "masterpiece")
      ? 4.6
      : 2.2;
  if (bestMood && bestScore >= minThreshold) return bestMood;
  if (fallbackMood) return fallbackMood;

  if (category === "horror") return "horror_eerie";
  if (category === "love") return "warm_memory";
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
    return narratorVoice === "Aoede"
      ? { role: "female_2", label: "কথকের সংলাপ" }
      : { role: "male_1", label: "কথকের সংলাপ" };
  }
  if (/(ছেলে|ভাই|বন্ধু|স্বামী|নিলয়|রাশেদ|তানভীর|ফাহিম|আরিফ|রাহাত|সাকিব|ইমরান|কবির|মইন|রফিক|জামাল|করিম|সজল)\s*(বলল|বললেন|জিজ্ঞেস|উত্তর|ডাকল)/.test(prevNarrator)) {
    return { role: "male_2", label: "পুরুষ চরিত্র" };
  }
  return alternateIdx % 2 === 0
    ? { role: "male_1", label: "চরিত্র ১" }
    : { role: "female_1", label: "চরিত্র ২" };
}

/**
 * Turns literary Bengali prose into natural spoken Bengali cadence so TTS sounds warm and human:
 * - softens stiff em-dashes and parenthetical translator notes
 * - smooths abrupt abbreviations like ২৪-বি -> ২৪ বি
 * - keeps breathing pauses clean and removes decorative markdown chars
 */
export function normalizeForHumanNarration(text: string): string {
  return String(text || "")
    .replace(/[“”"‘’]/g, " ")
    .replace(/\([^)]{1,45}\)/g, " ")
    .replace(/([০-৯\d]+)-([ক-হA-Za-z]+)/g, "$1 $2")
    .replace(/[—–]/g, ", ")
    .replace(/\.{4,}/g, "...")
    .replace(/={2,}|\*{1,}|#{1,}|`{1,}/g, " ")
    .replace(/,\s*,+/g, ", ")
    .replace(/।\s*,/g, "।")
    .replace(/^\s*[।,;:—–-]+\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Deterministic Audio Drama Splitter with Read-Along snippet & One-Shot SFX tagging.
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
  const NARR_MAX = 600;
  let currentMood: SceneMood = detectSceneMoodFromText(title, category);
  let dialogueAltCounter = 0;

  if (title.trim()) {
    const cleanTitle = title.replace(/[*#]/g, "").trim();
    segments.push({
      index: 0,
      chapterTitle: "ভূমিকা",
      text: `${cleanTitle}... শুনছেন জুব্রো রাতের গল্পের রেডিও।`,
      rawSnippet: cleanTitle,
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
        rawSnippet: cleaned.slice(0, 60),
        isDialogue: false,
        speakerRole: "narrator",
        speakerLabel: "কথক",
        voice: narratorVoice,
        sceneMood: currentMood,
        sfxEvent: detectOneShotSfx(cleaned),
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

      currentMood = detectSceneMoodFromText(cleanPara, category, currentMood);

      const quoteRegex = /[“"]([^“”"]{4,420})[”"]/g;
      let cursor = 0;
      let foundAnyQuote = false;
      let match: RegExpExecArray | null;

      while ((match = quoteRegex.exec(cleanPara)) !== null) {
        const before = cleanPara.slice(cursor, match.index).trim();
        const quoteRaw = match[1].trim();
        cursor = quoteRegex.lastIndex;

        const wordCount = quoteRaw.split(/\s+/).filter(Boolean).length;
        const looksLikeSpeech = wordCount >= 2 || /[?!।…]/.test(quoteRaw);

        if (!looksLikeSpeech) {
          appendNarratorText(
            cleanPara.slice(match.index - before.length, cursor)
          );
          continue;
        }

        foundAnyQuote = true;
        if (before) appendNarratorText(before);
        flushNarrator();

        const cleanedQuote = normalizeForHumanNarration(quoteRaw);
        if (!cleanedQuote) continue;

        const hint = heuristicCharacterForContext(
          lastNarratorSnippet || before,
          cleanedQuote,
          dialogueAltCounter++,
          narratorVoice
        );
        currentMood = detectSceneMoodFromText(
          cleanedQuote,
          category,
          currentMood
        );

        segments.push({
          index: segments.length,
          chapterTitle: ch.ordinalTitle,
          text: cleanedQuote,
          rawSnippet: quoteRaw.slice(0, 60),
          isDialogue: true,
          speakerRole: hint.role,
          speakerLabel: hint.label,
          voice: resolveCastVoice(hint.role, narratorVoice),
          sceneMood: currentMood,
          sfxEvent: detectOneShotSfx(cleanedQuote),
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
    // Collapse all narrator segments sharing the same voice into one chip (prefer named label over plain "কথক")
    const key =
      s.speakerRole === "narrator"
        ? `narrator::${s.voice}`
        : `${s.speakerRole}::${s.speakerLabel}::${s.voice}`;
    const existing = seen.get(key);
    const shouldReplace =
      existing &&
      s.speakerRole === "narrator" &&
      s.speakerLabel.length > existing.label.length;

    if (!existing || shouldReplace) {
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
