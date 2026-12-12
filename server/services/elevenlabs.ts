import { getConfig } from "../config.js";

export interface VoiceOption {
  voice_id: string;
  name: string;
  category: string;
  description: string;
}

export const PRESET_VOICES: VoiceOption[] = [
  {
    voice_id: "JBFqnCBsd6RMkjVDRZzb",
    name: "George",
    category: "Deep Cinematic",
    description: "Warm, resonant British baritone — ideal for Ultron.",
  },
  {
    voice_id: "nPczCjzI2devNBz1zQrb",
    name: "Brian",
    category: "Commanding",
    description: "Deep, authoritative American narrator.",
  },
  {
    voice_id: "onwK4e9ZLuTAKqWW03F9",
    name: "Daniel",
    category: "Analytical",
    description: "Crisp, composed British synthetic intelligence.",
  },
  {
    voice_id: "pNInz6obpgDQGcFmaJgB",
    name: "Adam",
    category: "Classic",
    description: "Clear, deep, high-presence voice.",
  },
  {
    voice_id: "EXAVITQu4vr4xnSDxMaL",
    name: "Sarah",
    category: "Neural Assistant",
    description: "Articulate, balanced, responsive voice.",
  },
];

export async function synthesizeElevenLabs(opts: {
  text: string;
  voiceId?: string;
  modelId?: string;
}): Promise<Response> {
  const cfg = getConfig();
  if (!cfg.elevenLabsApiKey) {
    throw new Error("ELEVENLABS_API_KEY is not configured");
  }

  const voiceId = opts.voiceId || cfg.elevenLabsVoiceId || "JBFqnCBsd6RMkjVDRZzb";
  const modelId = opts.modelId || cfg.elevenLabsModelId || "eleven_flash_v2_5";

  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`,
    {
      method: "POST",
      headers: {
        "xi-api-key": cfg.elevenLabsApiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: opts.text,
        model_id: modelId,
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.78,
          style: 0.25,
          use_speaker_boost: true,
        },
      }),
      signal: AbortSignal.timeout(25000),
    }
  );

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`ElevenLabs TTS error (${resp.status}): ${errText}`);
  }

  return resp;
}

export async function listElevenLabsVoices(): Promise<{
  voices: VoiceOption[];
  fromApi: boolean;
}> {
  const cfg = getConfig();
  if (!cfg.elevenLabsApiKey) {
    return { voices: PRESET_VOICES, fromApi: false };
  }

  try {
    const resp = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": cfg.elevenLabsApiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      return { voices: PRESET_VOICES, fromApi: false };
    }
    const json = (await resp.json()) as {
      voices?: Array<{
        voice_id: string;
        name: string;
        category?: string;
        description?: string;
      }>;
    };
    const apiVoices: VoiceOption[] = (json.voices ?? []).map((v) => ({
      voice_id: v.voice_id,
      name: v.name,
      category: v.category || "custom",
      description: v.description || "",
    }));
    return { voices: apiVoices.length ? apiVoices : PRESET_VOICES, fromApi: true };
  } catch {
    return { voices: PRESET_VOICES, fromApi: false };
  }
}
