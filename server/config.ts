import dotenv from "dotenv";
import { db } from "./db.js";

dotenv.config();

export interface AppConfig {
  port: number;
  geminiApiKey: string;
  geminiModel: string;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;
  elevenLabsModelId: string;
  youtubeApiKey: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioPhoneNumber: string;
  instagramAccessToken: string;
  instagramAccountId: string;
  indiamartCrmKey: string;
  tradeindiaUserId: string;
  tradeindiaProfileId: string;
  tradeindiaApiKey: string;
}

const SETTING_KEYS = [
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_VOICE_ID",
  "ELEVENLABS_MODEL_ID",
  "YOUTUBE_API_KEY",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_PHONE_NUMBER",
  "INSTAGRAM_ACCESS_TOKEN",
  "INSTAGRAM_ACCOUNT_ID",
  "INDIAMART_CRM_KEY",
  "TRADEINDIA_USER_ID",
  "TRADEINDIA_PROFILE_ID",
  "TRADEINDIA_API_KEY",
] as const;

function readDbSettings(): Record<string, string> {
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{
    key: string;
    value: string;
  }>;
  const out: Record<string, string> = {};
  for (const r of rows) {
    out[r.key] = r.value;
  }
  return out;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getConfig(): AppConfig {
  const saved = readDbSettings();
  const pick = (key: string, fallback = "") =>
    (saved[key] !== undefined && saved[key] !== "" ? saved[key] : process.env[key]) || fallback;

  return {
    port: Number(process.env.PORT || 4100),
    geminiApiKey: pick("GEMINI_API_KEY"),
    geminiModel: pick("GEMINI_MODEL", DEFAULT_GEMINI_MODEL),
    elevenLabsApiKey: pick("ELEVENLABS_API_KEY"),
    elevenLabsVoiceId: pick("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb"),
    elevenLabsModelId: pick("ELEVENLABS_MODEL_ID", "eleven_flash_v2_5"),
    youtubeApiKey: pick("YOUTUBE_API_KEY"),
    twilioAccountSid: pick("TWILIO_ACCOUNT_SID"),
    twilioAuthToken: pick("TWILIO_AUTH_TOKEN"),
    twilioPhoneNumber: pick("TWILIO_PHONE_NUMBER"),
    instagramAccessToken: pick("INSTAGRAM_ACCESS_TOKEN"),
    instagramAccountId: pick("INSTAGRAM_ACCOUNT_ID"),
    indiamartCrmKey: pick("INDIAMART_CRM_KEY"),
    tradeindiaUserId: pick("TRADEINDIA_USER_ID"),
    tradeindiaProfileId: pick("TRADEINDIA_PROFILE_ID"),
    tradeindiaApiKey: pick("TRADEINDIA_API_KEY"),
  };
}

export function getPublicConfig() {
  const cfg = getConfig();
  return {
    geminiConfigured: Boolean(cfg.geminiApiKey),
    geminiModel: cfg.geminiModel,
    elevenLabsConfigured: Boolean(cfg.elevenLabsApiKey),
    elevenLabsVoiceId: cfg.elevenLabsVoiceId,
    elevenLabsModelId: cfg.elevenLabsModelId,
    youtubeApiConfigured: Boolean(cfg.youtubeApiKey),
    twilioConfigured: Boolean(
      cfg.twilioAccountSid && cfg.twilioAuthToken && cfg.twilioPhoneNumber
    ),
    twilioPhoneNumber: cfg.twilioPhoneNumber ? `***${cfg.twilioPhoneNumber.slice(-4)}` : "",
    instagramConfigured: Boolean(cfg.instagramAccessToken),
    instagramAccountId: cfg.instagramAccountId,
    indiamartConfigured: Boolean(cfg.indiamartCrmKey),
    tradeindiaConfigured: Boolean(
      cfg.tradeindiaUserId && cfg.tradeindiaProfileId && cfg.tradeindiaApiKey
    ),
  };
}

export function updateConfig(updates: Record<string, string>) {
  const upsert = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  const del = db.prepare("DELETE FROM settings WHERE key = ?");

  for (const key of SETTING_KEYS) {
    if (key in updates) {
      const val = (updates[key] ?? "").trim();
      if (val === "__CLEAR__") {
        del.run(key);
      } else if (val !== "") {
        upsert.run(key, val);
      }
    }
  }
  return getPublicConfig();
}
