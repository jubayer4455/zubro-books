import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import type { SpeakerRole } from "./radio";

interface EdgeVoiceProfile {
  voice: string;
  altVoice: string;
}

function mapRoleToEdgeVoice(
  role: SpeakerRole,
  narratorVoice: string
): EdgeVoiceProfile {
  switch (role) {
    case "elder_male":
      return { voice: "bn-BD-PradeepNeural", altVoice: "bn-IN-BashkarNeural" };
    case "male_1":
      return { voice: "bn-IN-BashkarNeural", altVoice: "bn-BD-PradeepNeural" };
    case "male_2":
      return { voice: "bn-BD-PradeepNeural", altVoice: "bn-IN-BashkarNeural" };
    case "ghost":
      return { voice: "bn-IN-BashkarNeural", altVoice: "bn-BD-PradeepNeural" };
    case "elder_female":
      return { voice: "bn-IN-TanishaaNeural", altVoice: "bn-BD-NabanitaNeural" };
    case "female_ghost":
      return { voice: "bn-IN-TanishaaNeural", altVoice: "bn-BD-NabanitaNeural" };
    case "female_1":
      return { voice: "bn-BD-NabanitaNeural", altVoice: "bn-IN-TanishaaNeural" };
    case "female_2":
      return { voice: "bn-IN-TanishaaNeural", altVoice: "bn-BD-NabanitaNeural" };
    case "narrator":
    default:
      if (narratorVoice === "Aoede" || narratorVoice === "Kore" || narratorVoice === "Leda") {
        return { voice: "bn-BD-NabanitaNeural", altVoice: "bn-IN-TanishaaNeural" };
      }
      return { voice: "bn-BD-PradeepNeural", altVoice: "bn-IN-BashkarNeural" };
  }
}

function splitEdgeSubChunks(text: string, maxLen = 185): string[] {
  const clean = String(text || "")
    .replace(/\.{2,}/g, "। ")
    .replace(/…+/g, "। ")
    .replace(/[—–]+/g, ", ")
    .replace(/[<>]/g, " ")
    .replace(/&/g, " এবং ")
    .replace(/[“”"'‘’`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const parts = clean.split(/(?<=[।?!,;:])\s+/);
  const out: string[] = [];
  let cur = "";
  for (const part of parts) {
    if (!part) continue;
    const candidate = cur ? `${cur} ${part}` : part;
    if (candidate.length <= maxLen) {
      cur = candidate;
    } else {
      if (cur) out.push(cur);
      if (part.length <= maxLen) {
        cur = part;
      } else {
        for (let i = 0; i < part.length; i += maxLen) {
          out.push(part.slice(i, i + maxLen));
        }
        cur = "";
      }
    }
  }
  if (cur) out.push(cur);
  return out.filter(Boolean);
}

async function synthEdgeSingleChunk(voice: string, chunkText: string): Promise<Buffer | null> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(chunkText);

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Edge TTS timeout")), 12000);
      audioStream.on("data", (chunk: Buffer | Uint8Array) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on("end", () => {
        clearTimeout(timer);
        resolve();
      });
      audioStream.on("error", (err: Error) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    const out = Buffer.concat(chunks);
    return out.byteLength > 800 ? out : null;
  } finally {
    try {
      tts.close();
    } catch {}
  }
}

export async function synthesizeEdgeBengaliMp3(
  text: string,
  role: SpeakerRole,
  narratorVoice: string
): Promise<Buffer | null> {
  const profile = mapRoleToEdgeVoice(role, narratorVoice);
  const subChunks = splitEdgeSubChunks(text, 185);
  if (subChunks.length === 0) return null;

  const mp3Parts: Buffer[] = [];
  for (const chunk of subChunks) {
    let chunkBuf: Buffer | null = null;
    const voices = [profile.voice, profile.altVoice];
    for (let attempt = 0; attempt < voices.length; attempt++) {
      try {
        chunkBuf = await synthEdgeSingleChunk(voices[attempt], chunk);
        if (chunkBuf) break;
      } catch {
        // retry alternate regional Bengali neural voice
      }
    }
    if (!chunkBuf) return null;
    mp3Parts.push(chunkBuf);
  }

  const merged = Buffer.concat(mp3Parts);
  return merged.byteLength > 1000 ? merged : null;
}
