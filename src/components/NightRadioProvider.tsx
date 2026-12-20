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
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ZubroBook } from "@/lib/supabase";
import {
  getRecommendedVoice,
  RADIO_GENRES,
  RADIO_VOICES,
  RadioGenre,
  RadioSegment,
  RadioVoiceId,
} from "@/lib/radio";
import { SoundMode, soundscape } from "@/lib/soundscape";
import { toBanglaNumber } from "@/lib/chapters";

type SleepOption = "off" | "15" | "30" | "45" | "end_of_story";

const SOUND_OPTIONS: { id: SoundMode; label: string }[] = [
  { id: "off", label: "নীরব" },
  { id: "rain", label: "বৃষ্টি" },
  { id: "night", label: "নিঝুম রাত" },
  { id: "river", label: "নদী" },
];

const SLEEP_OPTIONS: { id: SleepOption; label: string }[] = [
  { id: "off", label: "বন্ধ" },
  { id: "15", label: "১৫ মি." },
  { id: "30", label: "৩০ মি." },
  { id: "45", label: "৪৫ মি." },
  { id: "end_of_story", label: "গল্প শেষে" },
];

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.25];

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
  const [segIndex, setSegIndex] = useState(0);
  const [voice, setVoice] = useState<RadioVoiceId>("Charon");
  const [autoVoice, setAutoVoice] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [ambient, setAmbient] = useState<SoundMode>("rain");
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
  const bookSegCacheRef = useRef<Map<string, RadioSegment[]>>(new Map());
  const playReqIdRef = useRef(0);
  const sleepTimerRef = useRef<number | null>(null);

  const makeCacheKey = (slug: string, idx: number, v: RadioVoiceId) =>
    `${slug}::${v}::${idx}`;

  const fetchAudioBlobUrl = useCallback(
    async (slug: string, idx: number, v: RadioVoiceId): Promise<string> => {
      const key = makeCacheKey(slug, idx, v);
      const cached = blobCacheRef.current.get(key);
      if (cached) return cached;

      const existing = inFlightRef.current.get(key);
      if (existing) return existing;

      const promise = (async () => {
        const res = await fetch(
          `/api/radio/tts?slug=${encodeURIComponent(slug)}&seg=${idx}&voice=${encodeURIComponent(
            v
          )}`
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);

        // Keep memory tidy (cap ~18 cached WAV chunks)
        if (blobCacheRef.current.size >= 18) {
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

  const fetchBookSegments = useCallback(async (slug: string) => {
    const cached = bookSegCacheRef.current.get(slug);
    if (cached) return cached;

    const res = await fetch(`/api/radio/book/${encodeURIComponent(slug)}`);
    if (!res.ok) throw new Error("গল্পের অডিও অংশ লোড করা যায়নি।");
    const data = await res.json();
    const segs = (data.segments || []) as RadioSegment[];
    bookSegCacheRef.current.set(slug, segs);
    return segs;
  }, []);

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

  const startPlaybackAt = useCallback(
    async (
      book: ZubroBook,
      segs: RadioSegment[],
      idx: number,
      targetVoice: RadioVoiceId
    ) => {
      if (!segs[idx]) return;
      const reqId = ++playReqIdRef.current;
      setIsLoading(true);
      setErrorMsg("");
      setSegIndex(idx);
      setSegProgress(0);

      try {
        const audioUrl = await fetchAudioBlobUrl(book.slug, idx, targetVoice);
        if (playReqIdRef.current !== reqId) return;

        const audio = audioRef.current;
        if (!audio) return;

        audio.src = audioUrl;
        audio.playbackRate = speed;
        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);

        if (ambient !== "off") {
          soundscape.play(ambient, 0.085);
        }

        // Prefetch next segment immediately for gapless storytelling
        if (segs[idx + 1]) {
          fetchAudioBlobUrl(book.slug, idx + 1, targetVoice).catch(() => {});
        }
      } catch {
        if (playReqIdRef.current !== reqId) return;
        setIsLoading(false);
        setIsPlaying(false);
        setErrorMsg("কণ্ঠস্বর লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      }
    },
    [ambient, fetchAudioBlobUrl, speed]
  );

  const playBookOnRadio = useCallback(
    async (book: ZubroBook, nextGenre?: RadioGenre) => {
      setIsOpen(true);
      setErrorMsg("");
      setCurrentBook(book);

      const chosenVoice = autoVoice ? getRecommendedVoice(book.category) : voice;
      if (autoVoice) setVoice(chosenVoice);

      if (nextGenre && nextGenre !== genre) {
        setGenre(nextGenre);
        loadPlaylist(nextGenre);
      } else if (playlist.length === 0) {
        loadPlaylist(genre);
      }

      setIsLoading(true);
      try {
        const segs = await fetchBookSegments(book.slug);
        setSegments(segs);
        if (segs.length === 0) {
          setIsLoading(false);
          setErrorMsg("এই গল্পটির পাঠ্য পাওয়া যায়নি।");
          return;
        }
        await startPlaybackAt(book, segs, 0, chosenVoice);
      } catch {
        setIsLoading(false);
        setErrorMsg("গল্পটি রেডিওতে লোড করা যায়নি।");
      }
    },
    [autoVoice, fetchBookSegments, genre, loadPlaylist, playlist.length, startPlaybackAt, voice]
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
      await startPlaybackAt(currentBook, segments, segIndex + 1, voice);
      return;
    }

    if (sleepMode === "end_of_story") {
      setIsPlaying(false);
      soundscape.stop();
      setSleepMode("off");
      setSleepRemainingSec(null);
      return;
    }

    // Auto-advance seamlessly to the next story in the radio playlist!
    await skipBook(1);
  }, [currentBook, segIndex, segments, skipBook, sleepMode, startPlaybackAt, voice]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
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
        if (ambient !== "off") soundscape.play(ambient, 0.085);
        return;
      } catch {}
    }

    await startPlaybackAt(currentBook, segments, segIndex, voice);
  }, [
    ambient,
    currentBook,
    errorMsg,
    genre,
    isPlaying,
    openRadio,
    segIndex,
    segments,
    speed,
    startPlaybackAt,
    voice,
  ]);

  const closeRadio = useCallback(() => {
    playReqIdRef.current++;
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

  const handleVoiceChange = async (nextVoice: RadioVoiceId) => {
    setAutoVoice(false);
    setVoice(nextVoice);
    if (currentBook && segments.length > 0 && isOpen) {
      await startPlaybackAt(currentBook, segments, segIndex, nextVoice);
    }
  };

  const handleAmbientChange = (nextMode: SoundMode) => {
    setAmbient(nextMode);
    if (isPlaying) {
      if (nextMode === "off") soundscape.stop();
      else soundscape.play(nextMode, 0.085);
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

  // Media Session API for lock-screen & Bluetooth headphones
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !currentBook) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentBook.title,
        artist: `ZUBRO রাতের গল্পের রেডিও · ${
          RADIO_VOICES.find((v) => v.id === voice)?.name || "কথক"
        }`,
        album: currentBook.category_label || "ZUBRO ডিজিটাল বইঘর",
        artwork: currentBook.cover_image_url
          ? [{ src: currentBook.cover_image_url, sizes: "720x1080", type: "image/png" }]
          : [],
      });
      navigator.mediaSession.setActionHandler("play", () => togglePlay());
      navigator.mediaSession.setActionHandler("pause", () => togglePlay());
      navigator.mediaSession.setActionHandler("previoustrack", () => skipBook(-1));
      navigator.mediaSession.setActionHandler("nexttrack", () => skipBook(1));
    } catch {}
  }, [currentBook, skipBook, togglePlay, voice]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      blobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      blobCacheRef.current.clear();
      soundscape.stop();
    };
  }, []);

  const activeSegment = segments[segIndex] || null;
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
          {/* Thin Radio Progress Track */}
          <div className="h-[2px] w-full bg-[#2E261F]">
            <div
              className="h-full bg-[#CF6D4F] transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>

          {/* Expandable Midnight Radio Studio Drawer */}
          {isExpanded && (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 border-b border-[#2E261F] max-h-[62vh] overflow-y-auto space-y-4">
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

              {/* Live Follow-Along Story Transcript */}
              {activeSegment && (
                <div className="bg-[#1D1915] border border-[#322A22] px-4 py-3 rounded-[2px]">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#B8A896] mb-1.5">
                    <span>
                      {activeSegment.chapterTitle} · অংশ{" "}
                      {toBanglaNumber(segIndex + 1)}/
                      {toBanglaNumber(segments.length)}
                    </span>
                    {currentBook && (
                      <Link
                        href={`/book/${currentBook.slug}`}
                        className="text-[#CF6D4F] hover:underline"
                      >
                        বইটি খুলুন →
                      </Link>
                    )}
                  </div>
                  <p className="font-serifBn text-sm sm:text-[15px] leading-relaxed text-[#F2EAE0]">
                    {activeSegment.text}
                  </p>
                </div>
              )}

              {/* Voice, Ambient Mixer, Speed & Sleep Timer Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#A89B8B]">কথকের কণ্ঠস্বর</p>
                  <div className="flex flex-wrap gap-1.5">
                    {RADIO_VOICES.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => handleVoiceChange(v.id)}
                        className={`px-2.5 py-1.5 border rounded-[2px] text-left transition-colors ${
                          voice === v.id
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
                      {ambient === "off" ? (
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
                        className={`px-2.5 py-1 border rounded-[2px] transition-colors ${
                          ambient === opt.id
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
                          ({toBanglaNumber(Math.ceil(sleepRemainingSec / 60))} মি.)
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

          {/* Compact Persistent Player Bar */}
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
                    ? "কথকের কণ্ঠ তৈরি হচ্ছে..."
                    : currentBook
                    ? `${
                        RADIO_VOICES.find((v) => v.id === voice)?.name || "রাফসান"
                      } · অংশ ${toBanglaNumber(segIndex + 1)}/${toBanglaNumber(
                        Math.max(1, segments.length)
                      )} · ${SOUND_OPTIONS.find((s) => s.id === ambient)?.label}`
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
