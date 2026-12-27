import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient, SUPABASE_ANON_KEY } from "./supabase";

export const ADMIN_COOKIE_NAME = "zubro_admin_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function getSessionSecretKey(): Buffer {
  const raw =
    process.env.ZUBRO_ADMIN_SESSION_SECRET ||
    process.env.ZUBRO_AUDIO_STORE_KEY ||
    `zubro-fallback-${SUPABASE_ANON_KEY}`;
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function encryptAdminSession(password: string): string {
  const key = getSessionSecretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const payload = JSON.stringify({
    pw: password,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  });
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptAdminSession(token: string): string | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const key = getSessionSecretKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decoded = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(decoded) as { pw?: string; exp?: number };
    if (!parsed?.pw || !parsed?.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.pw;
  } catch {
    return null;
  }
}

export function readAdminPassword(req: NextRequest, bodyPassword?: string): string {
  if (typeof bodyPassword === "string" && bodyPassword.trim().length > 0) {
    return bodyPassword.trim();
  }
  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (cookieVal) {
    const pw = decryptAdminSession(cookieVal);
    if (pw) return pw;
  }
  return "";
}

export function attachAdminSessionCookie(res: NextResponse, password: string): void {
  const token = encryptAdminSession(password);
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/admin",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearAdminSessionCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/admin",
    maxAge: 0,
  });
}

/**
 * Checks whether an incoming request carries a valid store key or encrypted admin session.
 */
export async function isAuthorizedInternalRequest(req: NextRequest): Promise<boolean> {
  const authHeader = (req.headers.get("authorization") || "").trim();
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.headers.get("x-zubro-store-key") || "").trim();

  const configuredKey = (process.env.ZUBRO_AUDIO_STORE_KEY || "").trim();
  if (token && configuredKey && token === configuredKey) {
    return true;
  }

  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (cookieVal) {
    const pw = decryptAdminSession(cookieVal);
    if (pw) {
      const supabase = getSupabaseClient();
      const { data } = await supabase.rpc("zubro_verify_admin", {
        p_password: pw,
      });
      if (Boolean(data)) return true;
    }
  }

  if (token) {
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase.rpc("zubro_verify_admin", {
        p_password: token,
      });
      if (Boolean(data)) return true;
    } catch {}
  }

  return false;
}
