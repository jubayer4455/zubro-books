/**
 * Client-side ZUBRO Personal Library, Radio Resume Position & New-Episode Alerts.
 * All persisted cleanly in localStorage with safe SSR guards.
 */

export interface RadioHistoryEntry {
  slug: string;
  title: string;
  category: string;
  category_label: string;
  cover_image_url?: string | null;
  segIndex: number;
  totalSegments: number;
  narratorVoice: string;
  updatedAt: number;
}

const FAVORITES_KEY = "zubro_favorites_v1";
const RADIO_HISTORY_KEY = "zubro_radio_history_v1";
const SEEN_BOOKS_KEY = "zubro_seen_books_v1";
const NOTIFY_OPTIN_KEY = "zubro_notify_optin_v1";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function getFavorites(): string[] {
  return readJson<string[]>(FAVORITES_KEY, []);
}

export function toggleFavorite(slug: string): string[] {
  const list = getFavorites();
  const next = list.includes(slug)
    ? list.filter((s) => s !== slug)
    : [slug, ...list].slice(0, 120);
  writeJson(FAVORITES_KEY, next);
  return next;
}

export function getRadioHistory(): RadioHistoryEntry[] {
  return readJson<RadioHistoryEntry[]>(RADIO_HISTORY_KEY, []);
}

export function getLastRadioSession(): RadioHistoryEntry | null {
  const history = getRadioHistory();
  return history[0] || null;
}

export function saveRadioProgress(entry: RadioHistoryEntry): void {
  const existing = getRadioHistory().filter((h) => h.slug !== entry.slug);
  const next = [entry, ...existing].slice(0, 20);
  writeJson(RADIO_HISTORY_KEY, next);
}

export function getSeenBookSlugs(): string[] {
  return readJson<string[]>(SEEN_BOOKS_KEY, []);
}

export function markBooksSeen(slugs: string[]): void {
  const merged = Array.from(new Set([...slugs, ...getSeenBookSlugs()])).slice(
    0,
    250
  );
  writeJson(SEEN_BOOKS_KEY, merged);
}

export function isNotifyOptIn(): boolean {
  return readJson<boolean>(NOTIFY_OPTIN_KEY, false);
}

export async function toggleNewStoryAlerts(): Promise<{
  enabled: boolean;
  permission: string;
}> {
  const current = isNotifyOptIn();
  if (current) {
    writeJson(NOTIFY_OPTIN_KEY, false);
    return { enabled: false, permission: "default" };
  }

  let perm = "granted";
  if (typeof window !== "undefined" && "Notification" in window) {
    try {
      perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
    } catch {
      perm = "default";
    }
  }
  writeJson(NOTIFY_OPTIN_KEY, true);
  return { enabled: true, permission: perm };
}

export function triggerNewBookNotification(title: string, slug: string) {
  if (
    typeof window === "undefined" ||
    !isNotifyOptIn() ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }
  try {
    const n = new Notification("ZUBRO · নতুন গল্প প্রকাশিত হয়েছে!", {
      body: `“${title}” এখন পড়তে ও রাতের গল্পের রেডিওতে শুনতে পারবেন।`,
      icon: "/api/icon?size=192",
      tag: `zubro-new-${slug}`,
    });
    n.onclick = () => {
      window.focus();
      window.location.href = `/book/${encodeURIComponent(slug)}?listen=1`;
    };
  } catch {}
}
