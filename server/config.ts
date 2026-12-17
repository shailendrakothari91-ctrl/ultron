import dotenv from "dotenv";
import { db } from "./db.js";

dotenv.config();

export type BrainProvider =
  | "auto"
  | "gemini"
  | "omniroute"
  | "freellmapi"
  | "ollama";

export const ALL_ORB_IDS = [
  "brain",
  "voice",
  "youtube",
  "calendar",
  "calls",
  "stocks",
  "memory",
  "instagram",
  "indiamart",
  "tradeindia",
  "email",
  "system",
] as const;

export interface AppConfig {
  port: number;
  brainProvider: BrainProvider;
  geminiApiKey: string;
  geminiModel: string;
  omnirouteBaseUrl: string;
  omnirouteApiKey: string;
  omnirouteModel: string;
  freellmapiBaseUrl: string;
  freellmapiApiKey: string;
  freellmapiModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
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
  emailUser: string;
  emailPass: string;
  emailFromName: string;
  emailSmtpHost: string;
  emailSmtpPort: number;
  emailImapHost: string;
  emailImapPort: number;
  systemShellEnabled: boolean;
  visibleOrbs: string[];
}

const SETTING_KEYS = [
  "BRAIN_PROVIDER",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "OMNIROUTE_BASE_URL",
  "OMNIROUTE_API_KEY",
  "OMNIROUTE_MODEL",
  "FREELLMAPI_BASE_URL",
  "FREELLMAPI_API_KEY",
  "FREELLMAPI_MODEL",
  "OLLAMA_BASE_URL",
  "OLLAMA_MODEL",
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
  "EMAIL_USER",
  "EMAIL_PASS",
  "EMAIL_FROM_NAME",
  "EMAIL_SMTP_HOST",
  "EMAIL_SMTP_PORT",
  "EMAIL_IMAP_HOST",
  "EMAIL_IMAP_PORT",
  "SYSTEM_SHELL_ENABLED",
  "VISIBLE_ORBS",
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

  const rawProvider = pick("BRAIN_PROVIDER", "auto").toLowerCase();
  const brainProvider = (
    ["auto", "gemini", "omniroute", "freellmapi", "ollama"].includes(rawProvider)
      ? rawProvider
      : "auto"
  ) as BrainProvider;

  const rawVisibleOrbs = pick("VISIBLE_ORBS", "");
  let visibleOrbs: string[] = [...ALL_ORB_IDS];
  if (rawVisibleOrbs) {
    try {
      const parsed = JSON.parse(rawVisibleOrbs);
      if (Array.isArray(parsed)) {
        visibleOrbs = parsed.map(String).filter((id) =>
          (ALL_ORB_IDS as readonly string[]).includes(id)
        );
      }
    } catch {
      visibleOrbs = rawVisibleOrbs
        .split(",")
        .map((s) => s.trim())
        .filter((id) => (ALL_ORB_IDS as readonly string[]).includes(id));
    }
  }

  return {
    port: Number(process.env.PORT || 4100),
    brainProvider,
    geminiApiKey: pick("GEMINI_API_KEY"),
    geminiModel: pick("GEMINI_MODEL", DEFAULT_GEMINI_MODEL),
    omnirouteBaseUrl: pick("OMNIROUTE_BASE_URL", "http://localhost:20128/v1"),
    omnirouteApiKey: pick("OMNIROUTE_API_KEY"),
    omnirouteModel: pick("OMNIROUTE_MODEL", "auto"),
    freellmapiBaseUrl: pick("FREELLMAPI_BASE_URL", "http://127.0.0.1:31415/v1"),
    freellmapiApiKey: pick("FREELLMAPI_API_KEY"),
    freellmapiModel: pick("FREELLMAPI_MODEL", "auto"),
    ollamaBaseUrl: pick("OLLAMA_BASE_URL", "http://localhost:11434/v1"),
    ollamaModel: pick("OLLAMA_MODEL", "llama3.2"),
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
    emailUser: pick("EMAIL_USER"),
    emailPass: pick("EMAIL_PASS"),
    emailFromName: pick("EMAIL_FROM_NAME", "Ultron Assistant"),
    emailSmtpHost: pick("EMAIL_SMTP_HOST", "smtp.gmail.com"),
    emailSmtpPort: Number(pick("EMAIL_SMTP_PORT", "465")),
    emailImapHost: pick("EMAIL_IMAP_HOST", "imap.gmail.com"),
    emailImapPort: Number(pick("EMAIL_IMAP_PORT", "993")),
    systemShellEnabled: pick("SYSTEM_SHELL_ENABLED", "false") === "true",
    visibleOrbs,
  };
}

export function getPublicConfig() {
  const cfg = getConfig();
  return {
    brainProvider: cfg.brainProvider,
    geminiConfigured: Boolean(cfg.geminiApiKey),
    geminiModel: cfg.geminiModel,
    omnirouteBaseUrl: cfg.omnirouteBaseUrl,
    omnirouteModel: cfg.omnirouteModel,
    omnirouteApiKeySet: Boolean(cfg.omnirouteApiKey),
    freellmapiBaseUrl: cfg.freellmapiBaseUrl,
    freellmapiModel: cfg.freellmapiModel,
    freellmapiApiKeySet: Boolean(cfg.freellmapiApiKey),
    ollamaBaseUrl: cfg.ollamaBaseUrl,
    ollamaModel: cfg.ollamaModel,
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
    emailConfigured: Boolean(cfg.emailUser && cfg.emailPass && cfg.emailSmtpHost),
    emailUser: cfg.emailUser,
    emailFromName: cfg.emailFromName,
    emailSmtpHost: cfg.emailSmtpHost,
    emailSmtpPort: cfg.emailSmtpPort,
    emailImapHost: cfg.emailImapHost,
    emailImapPort: cfg.emailImapPort,
    systemShellEnabled: cfg.systemShellEnabled,
    visibleOrbs: cfg.visibleOrbs,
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
