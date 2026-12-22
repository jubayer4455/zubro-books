import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import type { SpeakerRole } from "./radio";

interface EdgeVoiceProfile {
  voice: string;
  rate: string;
  pitch: string;
}

function mapRoleToEdgeVoice(
  role: SpeakerRole,
  narratorVoice: string
): EdgeVoiceProfile {
  switch (role) {
    case "elder_male":
      return { voice: "bn-BD-PradeepNeural", rate: "-10%", pitch: "-10Hz" };
    case "male_1":
      return { voice: "bn-IN-BashkarNeural", rate: "+0%", pitch: "+2Hz" };
    case "male_2":
      return { voice: "bn-BD-PradeepNeural", rate: "+2%", pitch: "+4Hz" };
    case "ghost":
      return { voice: "bn-IN-BashkarNeural", rate: "-13%", pitch: "-14Hz" };
    case "elder_female":
      return { voice: "bn-IN-TanishaaNeural", rate: "-8%", pitch: "-7Hz" };
    case "female_ghost":
      return { voice: "bn-IN-TanishaaNeural", rate: "-12%", pitch: "-9Hz" };
    case "female_1":
      return { voice: "bn-BD-NabanitaNeural", rate: "-3%", pitch: "+0Hz" };
    case "female_2":
      return { voice: "bn-IN-TanishaaNeural", rate: "+1%", pitch: "+4Hz" };
    case "narrator":
    default:
      if (narratorVoice === "Aoede" || narratorVoice === "Kore" || narratorVoice === "Leda") {
        return { voice: "bn-BD-NabanitaNeural", rate: "-5%", pitch: "-2Hz" };
      }
      return { voice: "bn-BD-PradeepNeural", rate: "-5%", pitch: "-4Hz" };
  }
}

export async function synthesizeEdgeBengaliMp3(
  text: string,
  role: SpeakerRole,
  narratorVoice: string
): Promise<Buffer | null> {
  const profile = mapRoleToEdgeVoice(role, narratorVoice);
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(
      profile.voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(text, {
      rate: profile.rate,
      pitch: profile.pitch,
    });

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Edge TTS timeout")), 14000);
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
    return out.byteLength > 1000 ? out : null;
  } catch {
    return null;
  } finally {
    try {
      tts.close();
    } catch {}
  }
}
