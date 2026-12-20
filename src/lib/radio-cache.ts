/**
 * Permanent browser IndexedDB audio cache for ZUBRO Night Story Radio.
 * Replays and resumed sessions load in ~0ms with zero Gemini API or network cost.
 */
const DB_NAME = "zubro-radio-cache-v2";
const STORE_NAME = "audio_turns";
const MAX_ENTRIES = 140;

interface CachedTurn {
  key: string;
  blob: Blob;
  savedAt: number;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("savedAt", "savedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getCachedAudioBlob(key: string): Promise<Blob | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const entry = req.result as CachedTurn | undefined;
        resolve(entry?.blob instanceof Blob ? entry.blob : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedAudioBlob(
  key: string,
  blob: Blob
): Promise<void> {
  if (!(blob instanceof Blob) || blob.size < 2000) return;
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put({ key, blob, savedAt: Date.now() } satisfies CachedTurn);

    // Lightweight LRU trim when exceeding MAX_ENTRIES
    const countReq = store.count();
    countReq.onsuccess = () => {
      const total = countReq.result;
      if (total <= MAX_ENTRIES) return;
      const excess = total - MAX_ENTRIES;
      const idx = store.index("savedAt");
      let deleted = 0;
      const cursorReq = idx.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor && deleted < excess) {
          cursor.delete();
          deleted++;
          cursor.continue();
        }
      };
    };
  } catch {}
}
