"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Headphones,
  Loader2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ZubroBook } from "@/lib/supabase";
import {
  ALL_CAST_VOICES,
  getRecommendedVoice,
  NarratorVoiceId,
  RADIO_GENRES,
  RADIO_VOICES,
  RadioCastMember,
  RadioGenre,
  RadioSegment,
  RadioVoiceId,
  SCENE_MOOD_META,
  SceneMood,
  SpeakerRole,
} from "@/lib/radio";
import { SoundMode, soundscape } from "@/lib/soundscape";
import { toBanglaNumber } from "@/lib/chapters";

type SleepOption = "off" | "15" | "30" | "45" | "end_of_story";
type AmbientChoice = "auto" | SoundMode;

const SOUND_OPTIONS: { id: AmbientChoice; label: string }[] = [
  { id: "auto", label: "অটো (গল্প অনুযায়ী)" },
  { id: "horror_eerie", label: "ভুতুড়ে" },
  { id: "rain_storm", label: "বৃষ্টি" },
  { id: "river_boat", label: "নদী" },
  { id: "train_station", label: "ট্রেন" },
  { id: "forest_night", label: "নিঝুম বন" },
  { id: "city_night", label: "শহর" },
  { id: "warm_memory", label: "স্মৃতি" },
  { id: "off", label: "নীরব" },
];

const SLEEP_OPTIONS: { id: SleepOption; label: string }[] = [
  { id: "off", label: "বন্ধ" },
  { id: "15", label: "১৫ মি." },
  { id: "30", label: "৩০ মি." },
  { id: "45", label: "৪৫ মি." },
  { id: "end_of_story", label: "গল্প শেষে" },
];

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

function speakerBadgeClasses(role: SpeakerRole): string {
  switch (role) {
    case "narrator":
      return "text-[#D4B898] border-[#4A3D31] bg-[#241E18]";
    case "male_1":
    case "male_2":
      return "text-[#8CC2E8] border-[#315069] bg-[#16232E]";
    case "elder_male":
      return "text-[#DFBA78] border-[#5E4A25] bg-[#261E11]";
    case "female_1":
    case "female_2":
    case "elder_female":
      return "text-[#EBA6BD] border-[#663649] bg-[#2A161E]";
    case "ghost":
      return "text-[#E68A82] border-[#69302B] bg-[#291312]";
    default:
      return "text-[#C8BCAE] border-[#3E352C] bg-[#201B16]";
  }
}

function volumeForMood(mood: SceneMood): number {
  if (mood === "horror_eerie") return 0.115;
  if (mood === "rain_storm") return 0.1;
  if (mood === "train_station") return 0.09;
  if (mood === "warm_memory") return 0.085;
  return 0.09;
}

interface RadioContextValue {
  isOpen: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  currentBook: ZubroBook | null;
  openRadio: (genre?: RadioGenre) => void;
  playBookOnRadio: (book: ZubroBook, genre?: RadioGenre) => void;
  togglePlay: () => void;
  closeRadio: () => void;
}

const RadioContext = createContext<RadioContextValue>({
  isOpen: false,
  isPlaying: false,
  isLoading: false,
  currentBook: null,
  openRadio: () => {},
  playBookOnRadio: () => {},
  togglePlay: () => {},
  closeRadio: () => {},
});

export function useNightRadio() {
  return useContext(RadioContext);
}

export function NightRadioProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [genre, setGenre] = useState<RadioGenre>("all");
  const [playlist, setPlaylist] = useState<ZubroBook[]>([]);
  const [playlistLoading, setPlaylistLoading] = useState(false);

  const [currentBook, setCurrentBook] = useState<ZubroBook | null>(null);
  const [segments, setSegments] = useState<RadioSegment[]>([]);
  const [cast, setCast] = useState<RadioCastMember[]>([]);
  const [aiDirected, setAiDirected] = useState(false);
  const [segIndex, setSegIndex] = useState(0);

  const [narratorVoice, setNarratorVoice] =
    useState<NarratorVoiceId>("Charon");
  const [autoVoice, setAutoVoice] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [ambientChoice, setAmbientChoice] = useState<AmbientChoice>("auto");
  const [activeMood, setActiveMood] = useState<SceneMood>("night_quiet");
  const [sleepMode, setSleepMode] = useState<SleepOption>("off");
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(
    null
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [segProgress, setSegProgress] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef<Map<string, Promise<string>>>(new Map());
  const bookScriptCacheRef = useRef<
    Map<
      string,
      { segments: RadioSegment[]; cast: RadioCastMember[]; aiDirected: boolean }
    >
  >(new Map());
  const playReqIdRef = useRef(0);
  const sleepTimerRef = useRef<number | null>(null);
  const gapTimerRef = useRef<number | null>(null);

  const makeCacheKey = (
    slug: string,
    idx: number,
    speakerVoice: RadioVoiceId
  ) => `${slug}::${speakerVoice}::${idx}`;

  const fetchAudioBlobUrl = useCallback(
    async (
      slug: string,
      idx: number,
      speakerVoice: RadioVoiceId,
      narrVoice: NarratorVoiceId
    ): Promise<string> => {
      const key = makeCacheKey(slug, idx, speakerVoice);
      const cached = blobCacheRef.current.get(key);
      if (cached) return cached;

      const existing = inFlightRef.current.get(key);
      if (existing) return existing;

      const promise = (async () => {
        const res = await fetch(
          `/api/radio/tts?slug=${encodeURIComponent(
            slug
          )}&seg=${idx}&voice=${encodeURIComponent(
            speakerVoice
          )}&narrator=${encodeURIComponent(narrVoice)}`
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);

        // Keep memory tidy (cap ~24 cached WAV turns)
        if (blobCacheRef.current.size >= 24) {
          const oldestKey = blobCacheRef.current.keys().next().value;
          if (oldestKey) {
            const oldUrl = blobCacheRef.current.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            blobCacheRef.current.delete(oldestKey);
          }
        }
        blobCacheRef.current.set(key, url);
        return url;
      })();

      inFlightRef.current.set(key, promise);
      try {
        return await promise;
      } finally {
        inFlightRef.current.delete(key);
      }
    },
    []
  );

  const fetchBookScript = useCallback(
    async (slug: string, narrVoice: NarratorVoiceId) => {
      const cacheKey = `${slug}::${narrVoice}`;
      const cached = bookScriptCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const res = await fetch(
        `/api/radio/book/${encodeURIComponent(
          slug
        )}?narrator=${encodeURIComponent(narrVoice)}`
      );
      if (!res.ok) throw new Error("গল্পের অডিও স্ক্রিপ্ট লোড করা যায়নি।");
      const data = await res.json();
      const payload = {
        segments: (data.segments || []) as RadioSegment[],
        cast: (data.cast || []) as RadioCastMember[],
        aiDirected: Boolean(data.aiDirected),
      };
      bookScriptCacheRef.current.set(cacheKey, payload);
      return payload;
    },
    []
  );

  const loadPlaylist = useCallback(
    async (targetGenre: RadioGenre): Promise<ZubroBook[]> => {
      setPlaylistLoading(true);
      try {
        const res = await fetch(
          `/api/radio/playlist?genre=${encodeURIComponent(targetGenre)}`
        );
        const data = await res.json();
        const items = (data.items || []) as ZubroBook[];
        setPlaylist(items);
        return items;
      } catch {
        return [];
      } finally {
        setPlaylistLoading(false);
      }
    },
    []
  );

  const applySoundscapeForSegment = useCallback(
    (seg: RadioSegment, choice: AmbientChoice) => {
      const mood = seg.sceneMood || "night_quiet";
      setActiveMood(mood);
      if (choice === "off") {
        soundscape.stop();
        return;
      }
      const modeToPlay: SoundMode = choice === "auto" ? mood : choice;
      const vol =
        choice === "auto"
          ? volumeForMood(mood)
          : volumeForMood((modeToPlay as SceneMood) || "night_quiet");
      soundscape.play(modeToPlay, vol);
    },
    []
  );

  const startPlaybackAt = useCallback(
    async (
      book: ZubroBook,
      segs: RadioSegment[],
      idx: number,
      narrVoice: NarratorVoiceId
    ) => {
      const seg = segs[idx];
      if (!seg) return;
      if (gapTimerRef.current !== null) {
        window.clearTimeout(gapTimerRef.current);
        gapTimerRef.current = null;
      }

      const reqId = ++playReqIdRef.current;
      setIsLoading(true);
      setErrorMsg("");
      setSegIndex(idx);
      setSegProgress(0);
      setActiveMood(seg.sceneMood || "night_quiet");

      const turnVoice: RadioVoiceId = seg.voice || narrVoice;

      try {
        const audioUrl = await fetchAudioBlobUrl(
          book.slug,
          idx,
          turnVoice,
          narrVoice
        );
        if (playReqIdRef.current !== reqId) return;

        const audio = audioRef.current;
        if (!audio) return;

        audio.src = audioUrl;
        audio.playbackRate = speed;
        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);

        applySoundscapeForSegment(seg, ambientChoice);

        // Gapless audio drama: prefetch next 2 turns immediately in exact character voices!
        const next1 = segs[idx + 1];
        if (next1) {
          fetchAudioBlobUrl(
            book.slug,
            idx + 1,
            next1.voice || narrVoice,
            narrVoice
          ).catch(() => {});
        }
        const next2 = segs[idx + 2];
        if (next2) {
          window.setTimeout(() => {
            if (playReqIdRef.current === reqId) {
              fetchAudioBlobUrl(
                book.slug,
                idx + 2,
                next2.voice || narrVoice,
                narrVoice
              ).catch(() => {});
            }
          }, 900);
        }
      } catch {
        if (playReqIdRef.current !== reqId) return;
        setIsLoading(false);
        setIsPlaying(false);
        setErrorMsg("কণ্ঠস্বর লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      }
    },
    [ambientChoice, applySoundscapeForSegment, fetchAudioBlobUrl, speed]
  );

  const playBookOnRadio = useCallback(
    async (book: ZubroBook, nextGenre?: RadioGenre) => {
      setIsOpen(true);
      setErrorMsg("");
      setCurrentBook(book);

      const chosenNarrator = autoVoice
        ? getRecommendedVoice(book.category)
        : narratorVoice;
      if (autoVoice) setNarratorVoice(chosenNarrator);

      if (nextGenre && nextGenre !== genre) {
        setGenre(nextGenre);
        loadPlaylist(nextGenre);
      } else if (playlist.length === 0) {
        loadPlaylist(genre);
      }

      setIsLoading(true);
      try {
        const script = await fetchBookScript(book.slug, chosenNarrator);
        setSegments(script.segments);
        setCast(script.cast);
        setAiDirected(script.aiDirected);

        if (script.segments.length === 0) {
          setIsLoading(false);
          setErrorMsg("এই গল্পটির পাঠ্য পাওয়া যায়নি।");
          return;
        }
        await startPlaybackAt(book, script.segments, 0, chosenNarrator);
      } catch {
        setIsLoading(false);
        setErrorMsg("গল্পটি রেডিওতে লোড করা যায়নি।");
      }
    },
    [
      autoVoice,
      fetchBookScript,
      genre,
      loadPlaylist,
      narratorVoice,
      playlist.length,
      startPlaybackAt,
    ]
  );

  const openRadio = useCallback(
    async (targetGenre?: RadioGenre) => {
      const g = targetGenre || genre;
      setIsOpen(true);
      setIsExpanded(true);
      setGenre(g);

      const items = await loadPlaylist(g);
      if (!currentBook && items.length > 0) {
        await playBookOnRadio(items[0], g);
      } else if (targetGenre && items.length > 0) {
        await playBookOnRadio(items[0], g);
      }
    },
    [currentBook, genre, loadPlaylist, playBookOnRadio]
  );

  const skipBook = useCallback(
    async (direction: 1 | -1) => {
      if (playlist.length === 0) return;
      const curIdx = currentBook
        ? playlist.findIndex((b) => b.slug === currentBook.slug)
        : -1;
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + direction + playlist.length) % playlist.length;
      await playBookOnRadio(playlist[nextIdx]);
    },
    [currentBook, playBookOnRadio, playlist]
  );

  const handleSegmentEnded = useCallback(async () => {
    if (!currentBook || segments.length === 0) return;

    if (segIndex + 1 < segments.length) {
      const prevSeg = segments[segIndex];
      const nextSeg = segments[segIndex + 1];
      // Natural radio-drama breath gap when speakers change!
      const speakerChanged = prevSeg?.speakerRole !== nextSeg?.speakerRole;
      const delayMs = speakerChanged ? 230 : 80;
      if (gapTimerRef.current !== null) {
        window.clearTimeout(gapTimerRef.current);
      }
      gapTimerRef.current = window.setTimeout(() => {
        startPlaybackAt(currentBook, segments, segIndex + 1, narratorVoice);
      }, delayMs);
      return;
    }

    if (sleepMode === "end_of_story") {
      setIsPlaying(false);
      soundscape.stop();
      setSleepMode("off");
      setSleepRemainingSec(null);
      return;
    }

    await skipBook(1);
  }, [
    currentBook,
    narratorVoice,
    segIndex,
    segments,
    skipBook,
    sleepMode,
    startPlaybackAt,
  ]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      if (gapTimerRef.current !== null) {
        window.clearTimeout(gapTimerRef.current);
        gapTimerRef.current = null;
      }
      setIsPlaying(false);
      soundscape.stop();
      return;
    }

    if (!currentBook) {
      await openRadio(genre);
      return;
    }

    if (audio.src && !errorMsg) {
      try {
        audio.playbackRate = speed;
        await audio.play();
        setIsPlaying(true);
        const seg = segments[segIndex];
        if (seg) applySoundscapeForSegment(seg, ambientChoice);
        return;
      } catch {}
    }

    await startPlaybackAt(currentBook, segments, segIndex, narratorVoice);
  }, [
    ambientChoice,
    applySoundscapeForSegment,
    currentBook,
    errorMsg,
    genre,
    isPlaying,
    narratorVoice,
    openRadio,
    segIndex,
    segments,
    speed,
    startPlaybackAt,
  ]);

  const closeRadio = useCallback(() => {
    playReqIdRef.current++;
    if (gapTimerRef.current !== null) {
      window.clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
    soundscape.stop();
    setIsPlaying(false);
    setIsLoading(false);
    setIsOpen(false);
    setIsExpanded(false);
  }, []);

  const handleNarratorChange = async (nextNarrator: NarratorVoiceId) => {
    setAutoVoice(false);
    setNarratorVoice(nextNarrator);
    if (currentBook && isOpen) {
      try {
        const script = await fetchBookScript(currentBook.slug, nextNarrator);
        setSegments(script.segments);
        setCast(script.cast);
        setAiDirected(script.aiDirected);
        await startPlaybackAt(
          currentBook,
          script.segments,
          Math.min(segIndex, Math.max(0, script.segments.length - 1)),
          nextNarrator
        );
      } catch {}
    }
  };

  const handleAmbientChange = (nextChoice: AmbientChoice) => {
    setAmbientChoice(nextChoice);
    if (isPlaying) {
      const seg = segments[segIndex];
      if (nextChoice === "off") {
        soundscape.stop();
      } else if (nextChoice === "auto") {
        soundscape.play(
          seg?.sceneMood || activeMood,
          volumeForMood(seg?.sceneMood || activeMood)
        );
      } else {
        soundscape.play(
          nextChoice,
          volumeForMood(nextChoice as SceneMood)
        );
      }
    }
  };

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  const handleSleepChange = (nextSleep: SleepOption) => {
    setSleepMode(nextSleep);
    if (nextSleep === "off" || nextSleep === "end_of_story") {
      setSleepRemainingSec(null);
    } else {
      setSleepRemainingSec(Number(nextSleep) * 60);
    }
  };

  // Sleep timer countdown
  useEffect(() => {
    if (sleepTimerRef.current !== null) {
      window.clearInterval(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    if (sleepRemainingSec === null || !isPlaying) return;

    sleepTimerRef.current = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (audioRef.current) audioRef.current.pause();
          soundscape.stop();
          setIsPlaying(false);
          setSleepMode("off");
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (sleepTimerRef.current !== null) {
        window.clearInterval(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
    };
  }, [isPlaying, sleepRemainingSec !== null]);

  // Media Session lock-screen controls
  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      !currentBook
    ) {
      return;
    }
    try {
      const seg = segments[segIndex];
      const speakerInfo = seg
        ? `${seg.speakerLabel} · ${ALL_CAST_VOICES[seg.voice]?.name || ""}`
        : RADIO_VOICES.find((v) => v.id === narratorVoice)?.name || "কথক";
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentBook.title,
        artist: `ZUBRO অডিও ড্রামা · ${speakerInfo}`,
        album: currentBook.category_label || "ZUBRO রাতের গল্পের রেডিও",
        artwork: currentBook.cover_image_url
          ? [
              {
                src: currentBook.cover_image_url,
                sizes: "720x1080",
                type: "image/jpeg",
              },
            ]
          : [],
      });
      navigator.mediaSession.setActionHandler("play", () => togglePlay());
      navigator.mediaSession.setActionHandler("pause", () => togglePlay());
      navigator.mediaSession.setActionHandler("previoustrack", () =>
        skipBook(-1)
      );
      navigator.mediaSession.setActionHandler("nexttrack", () => skipBook(1));
    } catch {}
  }, [currentBook, narratorVoice, segIndex, segments, skipBook, togglePlay]);

  useEffect(() => {
    return () => {
      if (gapTimerRef.current !== null) window.clearTimeout(gapTimerRef.current);
      blobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      blobCacheRef.current.clear();
      soundscape.stop();
    };
  }, []);

  const activeSegment = segments[segIndex] || null;
  const activeMoodMeta = SCENE_MOOD_META[activeMood] || SCENE_MOOD_META.night_quiet;
  const displayedSoundLabel =
    ambientChoice === "off"
      ? "নীরব"
      : ambientChoice === "auto"
      ? activeMoodMeta.shortLabel
      : SOUND_OPTIONS.find((s) => s.id === ambientChoice)?.label || "";
  const overallPct =
    segments.length > 0
      ? Math.min(
          100,
          Math.round(((segIndex + segProgress) / segments.length) * 100)
        )
      : 0;

  return (
    <RadioContext.Provider
      value={{
        isOpen,
        isPlaying,
        isLoading,
        currentBook,
        openRadio,
        playBookOnRadio,
        togglePlay,
        closeRadio,
      }}
    >
      <div className={isOpen ? "pb-20 sm:pb-24" : ""}>{children}</div>

      <audio
        ref={audioRef}
        preload="none"
        onEnded={handleSegmentEnded}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) {
            setSegProgress(el.currentTime / el.duration);
          }
        }}
        onError={() => {
          if (isPlaying) {
            setIsPlaying(false);
            setIsLoading(false);
            setErrorMsg("অডিও প্লেব্যাক থেমে গেছে। আবার চেষ্টা করুন।");
          }
        }}
      />

      {isOpen && (
        <aside
          aria-label="রাতের গল্পের রেডিও"
          className="fixed bottom-0 inset-x-0 z-50 bg-[#151210]/97 text-[#EFE8DC] border-t border-[#3A3128] shadow-[0_-12px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
        >
          {/* Progress Track */}
          <div className="h-[2px] w-full bg-[#2E261F]">
            <div
              className="h-full bg-[#CF6D4F] transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>

          {/* Expandable Audio Drama Studio Drawer */}
          {isExpanded && (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 border-b border-[#2E261F] max-h-[65vh] overflow-y-auto space-y-4">
              {/* Genre Stations */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#CF6D4F] font-medium shrink-0 mr-1">
                  <Radio className="w-3.5 h-3.5" />
                  <span>স্টেশন:</span>
                </span>
                {RADIO_GENRES.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => openRadio(g.id)}
                    className={`px-3 py-1 rounded-[2px] text-xs whitespace-nowrap border transition-colors ${
                      genre === g.id
                        ? "bg-[#CF6D4F] border-[#CF6D4F] text-[#151210] font-semibold"
                        : "border-[#3A3128] text-[#C8BCAE] hover:border-[#8C7A68]"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {/* Live Follow-Along Audio Drama Script + Active Speaker & Scene Mood */}
              {activeSegment && (
                <div className="bg-[#1D1915] border border-[#322A22] px-4 py-3 rounded-[2px] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border font-medium ${speakerBadgeClasses(
                          activeSegment.speakerRole
                        )}`}
                      >
                        {activeSegment.speakerLabel} ·{" "}
                        {ALL_CAST_VOICES[activeSegment.voice]?.name ||
                          activeSegment.voice}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[2px] border text-[10px] ${activeMoodMeta.colorClass}`}
                      >
                        {ambientChoice === "auto"
                          ? `আবহ: ${activeMoodMeta.label}`
                          : `আবহ: ${displayedSoundLabel}`}
                      </span>
                      <span className="text-[#9E9080]">
                        {activeSegment.chapterTitle} · অংশ{" "}
                        {toBanglaNumber(segIndex + 1)}/
                        {toBanglaNumber(segments.length)}
                      </span>
                    </div>
                    {currentBook && (
                      <Link
                        href={`/book/${currentBook.slug}`}
                        className="text-[#CF6D4F] hover:underline"
                      >
                        বইটি খুলুন →
                      </Link>
                    )}
                  </div>
                  <p
                    className={`font-serifBn text-sm sm:text-[15px] leading-relaxed ${
                      activeSegment.isDialogue
                        ? "text-[#FAF3E8] italic pl-3 border-l-2 border-[#CF6D4F]/70"
                        : "text-[#EDE5DA]"
                    }`}
                  >
                    {activeSegment.isDialogue
                      ? `“${activeSegment.text}”`
                      : activeSegment.text}
                  </p>
                </div>
              )}

              {/* Story Cast Lineup */}
              {cast.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#A89B8B] shrink-0">
                    <Users className="w-3.5 h-3.5 text-[#CF6D4F]" />
                    কণ্ঠশিল্পী{aiDirected ? " (AI কাস্ট)" : ""}:
                  </span>
                  {cast.map((m, idx) => (
                    <span
                      key={`${m.role}-${m.label}-${idx}`}
                      className={`shrink-0 px-2 py-0.5 rounded-[2px] border text-[10px] ${speakerBadgeClasses(
                        m.role
                      )}`}
                    >
                      {m.label} — {m.voiceName}
                    </span>
                  ))}
                </div>
              )}

              {/* Narrator Voice, Scene-Aware Ambient Soundscape, Speed & Sleep */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#A89B8B]">
                    মূল কথকের কণ্ঠ (চরিত্রগুলো অটো আলাদা কণ্ঠে বলবে)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {RADIO_VOICES.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => handleNarratorChange(v.id)}
                        className={`px-2.5 py-1.5 border rounded-[2px] text-left transition-colors ${
                          narratorVoice === v.id
                            ? "border-[#CF6D4F] bg-[#CF6D4F]/15 text-[#F6EFE6]"
                            : "border-[#322A22] text-[#B5A897] hover:border-[#6A5C4D]"
                        }`}
                      >
                        <span className="font-medium block">{v.name}</span>
                        <span className="text-[10px] opacity-75">{v.role}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#A89B8B] inline-flex items-center gap-1 mr-1">
                      {ambientChoice === "off" ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-[#CF6D4F]" />
                      )}
                      আবহ:
                    </span>
                    {SOUND_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => handleAmbientChange(opt.id)}
                        className={`px-2 py-1 border rounded-[2px] text-[11px] transition-colors ${
                          ambientChoice === opt.id
                            ? "border-[#CF6D4F] text-[#F6EFE6] bg-[#CF6D4F]/15"
                            : "border-[#322A22] text-[#B5A897]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-[#A89B8B] mr-0.5">
                        গতি:
                      </span>
                      {SPEED_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          onClick={() => handleSpeedChange(sp)}
                          className={`px-1.5 py-0.5 border rounded-[2px] text-[11px] ${
                            speed === sp
                              ? "border-[#CF6D4F] text-[#CF6D4F]"
                              : "border-[#322A22] text-[#B5A897]"
                          }`}
                        >
                          {toBanglaNumber(sp)}×
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <Timer className="w-3.5 h-3.5 text-[#A89B8B]" />
                      {SLEEP_OPTIONS.map((sl) => (
                        <button
                          key={sl.id}
                          onClick={() => handleSleepChange(sl.id)}
                          className={`px-1.5 py-0.5 border rounded-[2px] text-[11px] ${
                            sleepMode === sl.id
                              ? "border-[#CF6D4F] text-[#CF6D4F]"
                              : "border-[#322A22] text-[#B5A897]"
                          }`}
                        >
                          {sl.label}
                        </button>
                      ))}
                      {sleepRemainingSec !== null && (
                        <span className="text-[11px] text-[#CF6D4F] ml-1">
                          ({toBanglaNumber(Math.ceil(sleepRemainingSec / 60))}{" "}
                          মি.)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Up Next Queue */}
              <div className="space-y-1.5 pt-1 border-t border-[#2A231C]">
                <div className="flex items-center justify-between text-[11px] text-[#A89B8B]">
                  <span>
                    প্লেলিস্ট ({toBanglaNumber(playlist.length)}টি গল্প)
                  </span>
                  {playlistLoading && <span>লোড হচ্ছে...</span>}
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {playlist.slice(0, 14).map((b) => {
                    const active = currentBook?.slug === b.slug;
                    return (
                      <button
                        key={b.slug}
                        onClick={() => playBookOnRadio(b)}
                        className={`shrink-0 max-w-[180px] text-left px-3 py-2 border rounded-[2px] transition-colors ${
                          active
                            ? "border-[#CF6D4F] bg-[#CF6D4F]/15 text-[#FAF3EA]"
                            : "border-[#2E261F] text-[#BFB3A2] hover:border-[#6A5C4D]"
                        }`}
                      >
                        <p className="font-displayBn text-xs truncate">
                          {b.title}
                        </p>
                        <p className="text-[10px] text-[#9A8D7D] mt-0.5 truncate">
                          {b.category_label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Compact Persistent Mini-Bar */}
          <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-12 shrink-0 bg-[#251E18] border border-[#3E3328] overflow-hidden flex items-center justify-center">
                {currentBook?.cover_image_url ? (
                  <img
                    src={`${currentBook.cover_image_url}${
                      currentBook.cover_image_url.includes("?") ? "&" : "?"
                    }ed=2`}
                    alt=""
                    width={36}
                    height={48}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Headphones className="w-4 h-4 text-[#CF6D4F]" />
                )}
              </div>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="min-w-0 text-left flex-1"
              >
                <div className="flex items-center gap-2">
                  <p className="font-displayBn text-sm text-[#F5EFE6] truncate">
                    {currentBook?.title || "রাতের গল্পের রেডিও"}
                  </p>
                  {isPlaying && (
                    <span
                      aria-hidden="true"
                      className="inline-flex items-end gap-[2px] h-3 shrink-0"
                    >
                      <span className="w-[2px] h-2 bg-[#CF6D4F] animate-pulse" />
                      <span className="w-[2px] h-3 bg-[#CF6D4F] animate-pulse [animation-delay:150ms]" />
                      <span className="w-[2px] h-1.5 bg-[#CF6D4F] animate-pulse [animation-delay:300ms]" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#B3A595] truncate">
                  {errorMsg
                    ? errorMsg
                    : isLoading
                    ? "অডিও ড্রামার কণ্ঠ তৈরি হচ্ছে..."
                    : currentBook && activeSegment
                    ? `${activeSegment.speakerLabel} (${
                        ALL_CAST_VOICES[activeSegment.voice]?.name || "কথক"
                      }) · ${toBanglaNumber(segIndex + 1)}/${toBanglaNumber(
                        Math.max(1, segments.length)
                      )} · ${displayedSoundLabel}`
                    : "পছন্দের স্টেশন বেছে গল্প শুনুন"}
                </p>
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => skipBook(-1)}
                title="পূর্ববর্তী গল্প"
                className="p-2 text-[#C8BCAE] hover:text-[#FAF4EB] transition-colors hidden xs:inline-flex"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                onClick={togglePlay}
                disabled={isLoading && !errorMsg}
                aria-label={isPlaying ? "বিরতি" : "চালান"}
                className="w-10 h-10 rounded-full bg-[#CF6D4F] text-[#151210] hover:bg-[#DF7E60] flex items-center justify-center transition-colors disabled:opacity-70"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                onClick={() => skipBook(1)}
                title="পরবর্তী গল্প"
                className="p-2 text-[#C8BCAE] hover:text-[#FAF4EB] transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? "সংকুচিত করুন" : "রেডিও স্টুডিও খুলুন"}
                className="p-2 text-[#C8BCAE] hover:text-[#FAF4EB] transition-colors"
              >
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>

              <button
                onClick={closeRadio}
                title="রেডিও বন্ধ করুন"
                className="p-2 text-[#8C7E6E] hover:text-[#FAF4EB] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}
    </RadioContext.Provider>
  );
}
