import React, { useEffect, useState } from "react";
import { Check, KeyRound, Play, Sparkles, Volume2, X } from "lucide-react";
import type { PublicConfig, VoiceOption } from "../types";

interface SettingsModalProps {
  open: boolean;
  config: PublicConfig;
  onClose: () => void;
  onSave: (updates: Record<string, string>) => Promise<void>;
  onTestVoice: (text: string) => void;
}

const PRESET_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.5-pro",
  "gemini-3.0-flash",
  "gemini-2.5-flash",
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  onClose,
  onSave,
  onTestVoice,
}) => {
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState(config.geminiModel);
  const [elevenKey, setElevenKey] = useState("");
  const [voiceId, setVoiceId] = useState(config.elevenLabsVoiceId);
  const [elevenModel, setElevenModel] = useState(config.elevenLabsModelId);
  const [youtubeKey, setYoutubeKey] = useState("");
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [twilioPhone, setTwilioPhone] = useState("");
  const [igToken, setIgToken] = useState("");
  const [igAccountId, setIgAccountId] = useState(config.instagramAccountId || "");
  const [imKey, setImKey] = useState("");
  const [tiUserId, setTiUserId] = useState("");
  const [tiProfileId, setTiProfileId] = useState("");
  const [tiApiKey, setTiApiKey] = useState("");
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestResult, setGeminiTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setGeminiModel(config.geminiModel || "gemini-3.5-flash-lite");
    setVoiceId(config.elevenLabsVoiceId);
    setElevenModel(config.elevenLabsModelId);
    setIgAccountId(config.instagramAccountId || "");
    setGeminiTestResult(null);
    fetch("/api/tts/voices")
      .then((r) => r.json())
      .then((d) => setVoices(d.voices || []))
      .catch(() => {});
  }, [open, config]);

  if (!open) return null;

  const handleTestGemini = async () => {
    setTestingGemini(true);
    setGeminiTestResult(null);
    try {
      const res = await fetch("/api/config/test-gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: geminiKey.trim() || undefined,
          model: geminiModel.trim() || undefined,
        }),
      }).then((r) => r.json());
      setGeminiTestResult({ ok: Boolean(res.ok), message: res.message || "Unknown response" });
      if (res.ok && res.model && res.model !== geminiModel) {
        setGeminiModel(res.model);
      }
    } catch {
      setGeminiTestResult({ ok: false, message: "Could not reach Ultron backend." });
    } finally {
      setTestingGemini(false);
    }
  };

  const handleClearKey = async (keyName: string) => {
    await onSave({ [keyName]: "__CLEAR__" });
    if (keyName === "GEMINI_API_KEY") {
      setGeminiKey("");
      setGeminiTestResult(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        GEMINI_MODEL: geminiModel.trim() || "gemini-3.5-flash-lite",
        ELEVENLABS_VOICE_ID: voiceId,
        ELEVENLABS_MODEL_ID: elevenModel,
      };
      if (geminiKey.trim()) payload.GEMINI_API_KEY = geminiKey.trim();
      if (elevenKey.trim()) payload.ELEVENLABS_API_KEY = elevenKey.trim();
      if (youtubeKey.trim()) payload.YOUTUBE_API_KEY = youtubeKey.trim();
      if (twilioSid.trim()) payload.TWILIO_ACCOUNT_SID = twilioSid.trim();
      if (twilioToken.trim()) payload.TWILIO_AUTH_TOKEN = twilioToken.trim();
      if (twilioPhone.trim()) payload.TWILIO_PHONE_NUMBER = twilioPhone.trim();
      if (igToken.trim()) payload.INSTAGRAM_ACCESS_TOKEN = igToken.trim();
      if (igAccountId.trim()) payload.INSTAGRAM_ACCOUNT_ID = igAccountId.trim();
      if (imKey.trim()) payload.INDIAMART_CRM_KEY = imKey.trim();
      if (tiUserId.trim()) payload.TRADEINDIA_USER_ID = tiUserId.trim();
      if (tiProfileId.trim()) payload.TRADEINDIA_PROFILE_ID = tiProfileId.trim();
      if (tiApiKey.trim()) payload.TRADEINDIA_API_KEY = tiApiKey.trim();

      await onSave(payload);
      setGeminiKey("");
      setElevenKey("");
      setYoutubeKey("");
      setTwilioSid("");
      setTwilioToken("");
      setTwilioPhone("");
      setIgToken("");
      setImKey("");
      setTiUserId("");
      setTiProfileId("");
      setTiApiKey("");
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const modelChoices = Array.from(
    new Set([geminiModel, ...PRESET_GEMINI_MODELS].filter(Boolean))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="hud-panel hud-panel-crimson w-full max-w-xl overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider text-white">
                ULTRON CORE CONFIGURATION
              </h2>
              <p className="text-[11px] text-slate-400">
                Credentials are stored locally in SQLite on your machine.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* Gemini Brain */}
          <div className="rounded-xl border border-purple-500/25 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                <Sparkles className="h-3.5 w-3.5" /> Gemini Neural Brain
              </span>
              <div className="flex items-center gap-2">
                {config.geminiConfigured && (
                  <button
                    type="button"
                    onClick={() => handleClearKey("GEMINI_API_KEY")}
                    className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    Clear Key
                  </button>
                )}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono-tech ${
                    config.geminiConfigured
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {config.geminiConfigured ? "CONNECTED" : "LOCAL ROUTER MODE"}
                </span>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder={
                  config.geminiConfigured
                    ? "•••••••• (paste AIza... key to replace)"
                    : "Paste AIza... key from aistudio.google.com"
                }
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
              />
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-purple-400 focus:outline-none"
              >
                {modelChoices.map((m) => (
                  <option key={m} value={m}>
                    {m}
                    {m === "gemini-3.5-flash-lite" ? " (Recommended)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTestGemini}
                disabled={testingGemini}
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500/15 px-3 py-1.5 text-[11px] font-medium text-purple-200 ring-1 ring-purple-500/35 hover:bg-purple-500/25 disabled:opacity-50"
              >
                {testingGemini ? "Testing..." : "Test Gemini Key & Model"}
              </button>
              <span className="text-[10px] text-slate-400">
                Use an AI Studio key (<code className="text-purple-300">AIza...</code>)
              </span>
            </div>

            {geminiTestResult && (
              <p
                className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] ${
                  geminiTestResult.ok
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    : "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                }`}
              >
                {geminiTestResult.message}
              </p>
            )}
          </div>

          {/* ElevenLabs Voice */}
          <div className="rounded-xl border border-rose-500/25 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <Volume2 className="h-3.5 w-3.5" /> ElevenLabs Voice Matrix
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-mono-tech ${
                  config.elevenLabsConfigured
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-700/60 text-slate-300"
                }`}
              >
                {config.elevenLabsConfigured ? "ELEVENLABS ACTIVE" : "BROWSER FALLBACK"}
              </span>
            </div>
            <div className="space-y-2">
              <input
                type="password"
                value={elevenKey}
                onChange={(e) => setElevenKey(e.target.value)}
                placeholder={
                  config.elevenLabsConfigured
                    ? "•••••••• (leave blank to keep)"
                    : "Paste ELEVENLABS_API_KEY..."
                }
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-rose-400 focus:outline-none"
                >
                  {voices.map((v) => (
                    <option key={v.voice_id} value={v.voice_id}>
                      {v.name} ({v.category})
                    </option>
                  ))}
                </select>
                <select
                  value={elevenModel}
                  onChange={(e) => setElevenModel(e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-rose-400 focus:outline-none"
                >
                  <option value="eleven_flash_v2_5">eleven_flash_v2_5 (Low Latency)</option>
                  <option value="eleven_multilingual_v2">eleven_multilingual_v2 (High Fidelity)</option>
                  <option value="eleven_turbo_v2_5">eleven_turbo_v2_5</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  onTestVoice("Ultron neural voice matrix calibrated and awaiting your command.")
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-1.5 text-[11px] font-medium text-rose-200 ring-1 ring-rose-500/30 hover:bg-rose-500/25"
              >
                <Play className="h-3 w-3" /> Test Voice Output
              </button>
            </div>
          </div>

          {/* Optional YouTube & Twilio */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="mb-1.5 text-xs font-semibold text-red-300">
                YouTube API (Optional)
              </p>
              <input
                type="password"
                value={youtubeKey}
                onChange={(e) => setYoutubeKey(e.target.value)}
                placeholder={
                  config.youtubeApiConfigured
                    ? "•••••••• (API key set)"
                    : "Works without key; optional API key"
                }
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <p className="mb-1.5 text-xs font-semibold text-emerald-300">
                Twilio Calls (Optional)
              </p>
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={twilioSid}
                  onChange={(e) => setTwilioSid(e.target.value)}
                  placeholder="TWILIO_ACCOUNT_SID"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
                <input
                  type="password"
                  value={twilioToken}
                  onChange={(e) => setTwilioToken(e.target.value)}
                  placeholder="TWILIO_AUTH_TOKEN"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={twilioPhone}
                  onChange={(e) => setTwilioPhone(e.target.value)}
                  placeholder="From # (+1...)"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Optional Instagram Graph API */}
          <div className="rounded-xl border border-pink-500/25 bg-slate-950/60 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-semibold text-pink-300">
                Instagram Graph API (Optional)
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-mono-tech ${
                  config.instagramConfigured
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {config.instagramConfigured ? "CONNECTED" : "DRAFT STUDIO MODE"}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="password"
                value={igToken}
                onChange={(e) => setIgToken(e.target.value)}
                placeholder={
                  config.instagramConfigured
                    ? "•••••••• (leave blank to keep)"
                    : "INSTAGRAM_ACCESS_TOKEN"
                }
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
              <input
                type="text"
                value={igAccountId}
                onChange={(e) => setIgAccountId(e.target.value)}
                placeholder="IG Business Account ID (optional)"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Optional IndiaMART & TradeIndia */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-teal-500/25 bg-slate-950/60 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-xs font-semibold text-teal-300">IndiaMART CRM</p>
                <span className="font-mono-tech text-[9px] text-slate-400">
                  {config.indiamartConfigured ? "LINKED" : "PIPELINE"}
                </span>
              </div>
              <input
                type="password"
                value={imKey}
                onChange={(e) => setImKey(e.target.value)}
                placeholder={
                  config.indiamartConfigured
                    ? "•••••••• (CRM key set)"
                    : "INDIAMART_CRM_KEY"
                }
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-orange-500/25 bg-slate-950/60 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-xs font-semibold text-orange-300">TradeIndia API</p>
                <span className="font-mono-tech text-[9px] text-slate-400">
                  {config.tradeindiaConfigured ? "LINKED" : "PIPELINE"}
                </span>
              </div>
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={tiUserId}
                  onChange={(e) => setTiUserId(e.target.value)}
                  placeholder="TRADEINDIA_USER_ID"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={tiProfileId}
                  onChange={(e) => setTiProfileId(e.target.value)}
                  placeholder="TRADEINDIA_PROFILE_ID"
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
                <input
                  type="password"
                  value={tiApiKey}
                  onChange={(e) => setTiApiKey(e.target.value)}
                  placeholder={
                    config.tradeindiaConfigured
                      ? "•••••••• (API key set)"
                      : "TRADEINDIA_API_KEY"
                  }
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-emerald-400">
              {savedNotice && (
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3.5 w-3.5" /> Configuration saved
                </span>
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.4)] transition hover:bg-rose-400 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Configuration"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
