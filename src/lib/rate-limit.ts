import { NextRequest } from "next/server";

interface Bucket {
  timestamps: number[];
}

const stores = new Map<string, Map<string, Bucket>>();
let lastPrune = Date.now();

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Simple sliding-window rate limiter per namespace and IP address.
 */
export function checkRateLimit(
  namespace: string,
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  let nsMap = stores.get(namespace);
  if (!nsMap) {
    nsMap = new Map();
    stores.set(namespace, nsMap);
  }

  if (now - lastPrune > 5 * 60 * 1000) {
    lastPrune = now;
    for (const [, map] of stores) {
      for (const [k, b] of map) {
        if (
          b.timestamps.length === 0 ||
          b.timestamps[b.timestamps.length - 1] < now - 3600_000
        ) {
          map.delete(k);
        }
      }
    }
  }

  const bucket = nsMap.get(key) || { timestamps: [] };
  const cutoff = now - windowMs;
  const recent = bucket.timestamps.filter((t) => t > cutoff);

  if (recent.length >= maxRequests) {
    bucket.timestamps = recent;
    nsMap.set(key, bucket);
    const oldest = recent[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  bucket.timestamps = recent;
  nsMap.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
  };
}
