import React, { useEffect, useState } from "react";
import { Check, Cpu, Eye, KeyRound, Play, Sparkles, Volume2, X } from "lucide-react";
import type { BrainProvider, OrbId, PublicConfig, VoiceOption } from "../types";
import { ALL_SATELLITES } from "./OrbsCanvas";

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

const BRAIN_PROVIDERS: Array<{ id: BrainProvider; label: string; hint: string }> = [
  { id: "auto", label: "Auto", hint: "Gemini → OmniRoute → FreeLLMAPI → Ollama" },
  { id: "gemini", label: "Gemini", hint: "Google AI Studio direct" },
  { id: "omniroute", label: "OmniRoute", hint: "Local router (:20128/v1)" },
  { id: "freellmapi", label: "FreeLLMAPI", hint: "Local router (:31415 / :3001)" },
  { id: "ollama", label: "Ollama", hint: "Local weights (:11434/v1)" },
];

type TestableProvider = Exclude<BrainProvider, "auto">;

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  onClose,
  onSave,
  onTestVoice,
}) => {
  const [brainProvider, setBrainProvider] = useState<BrainProvider>(config.brainProvider || "auto");
  const [providerTab, setProviderTab] = useState<TestableProvider>("gemini");

  // Gemini
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState(config.geminiModel);

  // OmniRoute
  const [omniBaseUrl, setOmniBaseUrl] = useState(config.omnirouteBaseUrl);
  const [omniApiKey, setOmniApiKey] = useState("");
  const [omniModel, setOmniModel] = useState(config.omnirouteModel);

  // FreeLLMAPI
  const [freeBaseUrl, setFreeBaseUrl] = useState(config.freellmapiBaseUrl);
  const [freeApiKey, setFreeApiKey] = useState("");
  const [freeModel, setFreeModel] = useState(config.freellmapiModel);

  // Ollama
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState(config.ollamaBaseUrl);
  const [ollamaModel, setOllamaModel] = useState(config.ollamaModel);

  // Other Integrations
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
  const [emailUser, setEmailUser] = useState(config.emailUser || "");
  const [emailPass, setEmailPass] = useState("");
  const [emailFromName, setEmailFromName] = useState(config.emailFromName || "Ultron Assistant");
  const [emailSmtpHost, setEmailSmtpHost] = useState(config.emailSmtpHost || "smtp.gmail.com");
  const [emailSmtpPort, setEmailSmtpPort] = useState(String(config.emailSmtpPort || 465));
  const [emailImapHost, setEmailImapHost] = useState(config.emailImapHost || "imap.gmail.com");
  const [emailImapPort, setEmailImapPort] = useState(String(config.emailImapPort || 993));
  const [visibleOrbs, setVisibleOrbs] = useState<OrbId[]>(
    config.visibleOrbs || ALL_SATELLITES.map((s) => s.id)
  );
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testingProvider, setTestingProvider] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    models?: string[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setBrainProvider(config.brainProvider || "auto");
    if (config.brainProvider !== "auto") {
      setProviderTab(config.brainProvider);
    }
    setGeminiModel(config.geminiModel || "gemini-3.5-flash-lite");
    setOmniBaseUrl(config.omnirouteBaseUrl || "http://localhost:20128/v1");
    setOmniModel(config.omnirouteModel || "auto");
    setFreeBaseUrl(config.freellmapiBaseUrl || "http://127.0.0.1:31415/v1");
    setFreeModel(config.freellmapiModel || "auto");
    setOllamaBaseUrl(config.ollamaBaseUrl || "http://localhost:11434/v1");
    setOllamaModel(config.ollamaModel || "llama3.2");
    setVoiceId(config.elevenLabsVoiceId);
    setElevenModel(config.elevenLabsModelId);
    setIgAccountId(config.instagramAccountId || "");
    setEmailUser(config.emailUser || "");
    setEmailFromName(config.emailFromName || "Ultron Assistant");
    setEmailSmtpHost(config.emailSmtpHost || "smtp.gmail.com");
    setEmailSmtpPort(String(config.emailSmtpPort || 465));
    setEmailImapHost(config.emailImapHost || "imap.gmail.com");
    setEmailImapPort(String(config.emailImapPort || 993));
    setVisibleOrbs(config.visibleOrbs || ALL_SATELLITES.map((s) => s.id));
    setTestResult(null);
    fetch("/api/tts/voices")
      .then((r) => r.json())
      .then((d) => setVoices(d.voices || []))
      .catch(() => {});
  }, [open, config]);

  if (!open) return null;

  const handleTestProvider = async (target: TestableProvider) => {
    setTestingProvider(true);
    setTestResult(null);
    try {
      const payload: Record<string, string | undefined> = { provider: target };
      if (target === "gemini") {
        payload.apiKey = geminiKey.trim() || undefined;
        payload.model = geminiModel.trim() || undefined;
      } else if (target === "omniroute") {
        payload.baseUrl = omniBaseUrl.trim() || undefined;
        payload.apiKey = omniApiKey.trim() || undefined;
        payload.model = omniModel.trim() || undefined;
      } else if (target === "freellmapi") {
        payload.baseUrl = freeBaseUrl.trim() || undefined;
        payload.apiKey = freeApiKey.trim() || undefined;
        payload.model = freeModel.trim() || undefined;
      } else if (target === "ollama") {
        payload.baseUrl = ollamaBaseUrl.trim() || undefined;
        payload.model = ollamaModel.trim() || undefined;
      }

      const res = await fetch("/api/config/test-provider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

      setTestResult({
        ok: Boolean(res.ok),
        message: res.message || "Unknown response",
        models: Array.isArray(res.models) ? res.models : [],
      });

      if (res.ok && res.model) {
        if (target === "gemini") setGeminiModel(res.model);
        if (target === "omniroute") setOmniModel(res.model);
        if (target === "freellmapi") setFreeModel(res.model);
        if (target === "ollama") setOllamaModel(res.model);
      }
    } catch {
      setTestResult({ ok: false, message: "Could not reach Ultron backend." });
    } finally {
      setTestingProvider(false);
    }
  };

  const handleClearKey = async (keyName: string) => {
    await onSave({ [keyName]: "__CLEAR__" });
    if (keyName === "GEMINI_API_KEY") setGeminiKey("");
    if (keyName === "OMNIROUTE_API_KEY") setOmniApiKey("");
    if (keyName === "FREELLMAPI_API_KEY") setFreeApiKey("");
    setTestResult(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        BRAIN_PROVIDER: brainProvider,
        GEMINI_MODEL: geminiModel.trim() || "gemini-3.5-flash-lite",
        OMNIROUTE_BASE_URL: omniBaseUrl.trim() || "http://localhost:20128/v1",
        OMNIROUTE_MODEL: omniModel.trim() || "auto",
        FREELLMAPI_BASE_URL: freeBaseUrl.trim() || "http://127.0.0.1:31415/v1",
        FREELLMAPI_MODEL: freeModel.trim() || "auto",
        OLLAMA_BASE_URL: ollamaBaseUrl.trim() || "http://localhost:11434/v1",
        OLLAMA_MODEL: ollamaModel.trim() || "llama3.2",
        ELEVENLABS_VOICE_ID: voiceId,
        ELEVENLABS_MODEL_ID: elevenModel,
        EMAIL_FROM_NAME: emailFromName.trim() || "Ultron Assistant",
        EMAIL_SMTP_HOST: emailSmtpHost.trim() || "smtp.gmail.com",
        EMAIL_SMTP_PORT: emailSmtpPort.trim() || "465",
        EMAIL_IMAP_HOST: emailImapHost.trim() || "imap.gmail.com",
        EMAIL_IMAP_PORT: emailImapPort.trim() || "993",
        VISIBLE_ORBS: JSON.stringify(visibleOrbs),
      };
      if (emailUser.trim()) payload.EMAIL_USER = emailUser.trim();
      if (emailPass.trim()) payload.EMAIL_PASS = emailPass.trim();
      if (geminiKey.trim()) payload.GEMINI_API_KEY = geminiKey.trim();
      if (omniApiKey.trim()) payload.OMNIROUTE_API_KEY = omniApiKey.trim();
      if (freeApiKey.trim()) payload.FREELLMAPI_API_KEY = freeApiKey.trim();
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
      setOmniApiKey("");
      setFreeApiKey("");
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
      setEmailPass("");
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const modelChoices = Array.from(
    new Set([geminiModel, ...PRESET_GEMINI_MODELS].filter(Boolean))
  );

  const selectModelFromPill = (m: string) => {
    if (providerTab === "gemini") setGeminiModel(m);
    if (providerTab === "omniroute") setOmniModel(m);
    if (providerTab === "freellmapi") setFreeModel(m);
    if (providerTab === "ollama") setOllamaModel(m);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="hud-panel hud-panel-crimson w-full max-w-2xl overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-wider text-white">
                ULTRON CORE CONFIGURATION
              </h2>
              <p className="text-[11px] text-slate-400">
                Credentials and local router endpoints are stored locally in SQLite.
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

        <form onSubmit={handleSave} className="max-h-[78vh] space-y-4 overflow-y-auto p-5">
          {/* Active Brain Provider Selector */}
          <div className="rounded-xl border border-purple-500/30 bg-slate-950/70 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                <Cpu className="h-3.5 w-3.5" /> Active Brain Routing Mode
              </span>
              <span className="font-mono-tech text-[10px] text-slate-400">
                {BRAIN_PROVIDERS.find((b) => b.id === brainProvider)?.hint}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {BRAIN_PROVIDERS.map((bp) => {
                const active = brainProvider === bp.id;
                return (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => {
                      setBrainProvider(bp.id);
                      if (bp.id !== "auto") {
                        setProviderTab(bp.id);
                        setTestResult(null);
                      }
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-mono-tech transition ${
                      active
                        ? "bg-purple-500/25 text-purple-100 ring-1 ring-purple-400/60"
                        : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {bp.label}
                  </button>
                );
              })}
            </div>

            {/* Provider Detail Tabs */}
            <div className="mt-3 flex gap-1.5 border-b border-white/10 pb-2">
              {(["gemini", "omniroute", "freellmapi", "ollama"] as TestableProvider[]).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setProviderTab(tab);
                      setTestResult(null);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-mono-tech uppercase transition ${
                      providerTab === tab
                        ? "bg-white/15 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab === "freellmapi" ? "FreeLLMAPI" : tab}
                  </button>
                )
              )}
            </div>

            {/* Gemini Config */}
            {providerTab === "gemini" && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 text-purple-200">
                    <Sparkles className="h-3 w-3" /> Google AI Studio (`AIza...`)
                  </span>
                  {config.geminiConfigured && (
                    <button
                      type="button"
                      onClick={() => handleClearKey("GEMINI_API_KEY")}
                      className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      Clear Key
                    </button>
                  )}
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
              </div>
            )}

            {/* OmniRoute Config */}
            {providerTab === "omniroute" && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-cyan-200">
                    Local OmniRoute OpenAI-Compatible Endpoint
                  </span>
                  {config.omnirouteApiKeySet && (
                    <button
                      type="button"
                      onClick={() => handleClearKey("OMNIROUTE_API_KEY")}
                      className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      Clear Key
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={omniBaseUrl}
                    onChange={(e) => setOmniBaseUrl(e.target.value)}
                    placeholder="http://localhost:20128/v1"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={omniModel}
                    onChange={(e) => setOmniModel(e.target.value)}
                    placeholder="auto (or combo/model)"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <input
                  type="password"
                  value={omniApiKey}
                  onChange={(e) => setOmniApiKey(e.target.value)}
                  placeholder={
                    config.omnirouteApiKeySet
                      ? "•••••••• (OmniRoute key set)"
                      : "Optional OmniRoute API key (leave blank if keyless)"
                  }
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            )}

            {/* FreeLLMAPI Config */}
            {providerTab === "freellmapi" && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-emerald-200">
                    Local FreeLLMAPI Router Endpoint
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFreeBaseUrl("http://127.0.0.1:31415/v1")}
                      className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                    >
                      Desktop :31415
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreeBaseUrl("http://localhost:3001/v1")}
                      className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                    >
                      Server :3001
                    </button>
                    {config.freellmapiApiKeySet && (
                      <button
                        type="button"
                        onClick={() => handleClearKey("FREELLMAPI_API_KEY")}
                        className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        Clear Key
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={freeBaseUrl}
                    onChange={(e) => setFreeBaseUrl(e.target.value)}
                    placeholder="http://127.0.0.1:31415/v1"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={freeModel}
                    onChange={(e) => setFreeModel(e.target.value)}
                    placeholder="auto"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <input
                  type="password"
                  value={freeApiKey}
                  onChange={(e) => setFreeApiKey(e.target.value)}
                  placeholder={
                    config.freellmapiApiKeySet
                      ? "•••••••• (FreeLLMAPI key set)"
                      : "Paste FreeLLMAPI unified key (from dashboard/tray)"
                  }
                  className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            )}

            {/* Ollama Config */}
            {providerTab === "ollama" && (
              <div className="mt-3 space-y-2">
                <p className="text-[11px] text-amber-200">
                  Local Ollama Server (auto-discovers installed models via `/v1/models` & `/api/tags`)
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={ollamaBaseUrl}
                    onChange={(e) => setOllamaBaseUrl(e.target.value)}
                    placeholder="http://localhost:11434/v1"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={ollamaModel}
                    onChange={(e) => setOllamaModel(e.target.value)}
                    placeholder="llama3.2"
                    className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-xs font-mono-tech text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleTestProvider(providerTab)}
                disabled={testingProvider}
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-500/15 px-3 py-1.5 text-[11px] font-medium text-purple-200 ring-1 ring-purple-500/35 hover:bg-purple-500/25 disabled:opacity-50"
              >
                {testingProvider
                  ? "Testing..."
                  : `Test ${providerTab === "freellmapi" ? "FreeLLMAPI" : providerTab} & Discover Models`}
              </button>
              <span className="text-[10px] text-slate-400">
                Tool calling enabled on all compatible models
              </span>
            </div>

            {testResult && (
              <div
                className={`mt-2 rounded-lg px-2.5 py-2 text-[11px] ${
                  testResult.ok
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    : "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                }`}
              >
                <p>{testResult.message}</p>
                {testResult.models && testResult.models.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {testResult.models.slice(0, 10).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => selectModelFromPill(m)}
                        className="rounded bg-black/30 px-1.5 py-0.5 font-mono-tech text-[10px] text-white hover:bg-white/20"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Visible Orbs Selector */}
          <div className="rounded-xl border border-cyan-500/25 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <Eye className="h-3.5 w-3.5" /> Visible Orbs & HUD Modules ({visibleOrbs.length}/{ALL_SATELLITES.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVisibleOrbs(ALL_SATELLITES.map((s) => s.id))}
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleOrbs([
                      "brain",
                      "voice",
                      "youtube",
                      "calendar",
                      "calls",
                      "stocks",
                      "memory",
                      "system",
                    ])
                  }
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                >
                  Core Only
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleOrbs([])}
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                >
                  Center Orb Only
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {ALL_SATELLITES.map((sat) => {
                const selected = visibleOrbs.includes(sat.id);
                return (
                  <button
                    key={sat.id}
                    type="button"
                    onClick={() =>
                      setVisibleOrbs((prev) =>
                        prev.includes(sat.id)
                          ? prev.filter((id) => id !== sat.id)
                          : [...prev, sat.id]
                      )
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-mono-tech transition ${
                      selected
                        ? "border-cyan-400/45 bg-cyan-500/15 text-white"
                        : "border-white/5 bg-slate-900/50 text-slate-500 hover:border-white/15 hover:text-slate-300"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full transition"
                      style={{
                        backgroundColor: sat.color,
                        opacity: selected ? 1 : 0.28,
                      }}
                    />
                    <span className="truncate">{sat.label}</span>
                  </button>
                );
              })}
            </div>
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

          {/* Optional Email SMTP & IMAP */}
          <div className="rounded-xl border border-indigo-500/25 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-indigo-300">
                Email SMTP & IMAP (Optional)
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEmailSmtpHost("smtp.gmail.com");
                    setEmailSmtpPort("465");
                    setEmailImapHost("imap.gmail.com");
                    setEmailImapPort("993");
                  }}
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                >
                  Gmail Preset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailSmtpHost("smtp-mail.outlook.com");
                    setEmailSmtpPort("587");
                    setEmailImapHost("outlook.office365.com");
                    setEmailImapPort("993");
                  }}
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-tech text-slate-300 hover:bg-white/10"
                >
                  Outlook Preset
                </button>
                <span className="font-mono-tech text-[9px] text-slate-400">
                  {config.emailConfigured ? "CONFIGURED" : "LOCAL OUTBOX"}
                </span>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={emailUser}
                onChange={(e) => setEmailUser(e.target.value)}
                placeholder="EMAIL_USER (you@gmail.com)"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <input
                type="password"
                value={emailPass}
                onChange={(e) => setEmailPass(e.target.value)}
                placeholder={
                  config.emailConfigured
                    ? "•••••••• (App Password set)"
                    : "EMAIL_PASS (App Password)"
                }
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              <input
                type="text"
                value={emailSmtpHost}
                onChange={(e) => setEmailSmtpHost(e.target.value)}
                placeholder="SMTP Host (smtp.gmail.com)"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] font-mono-tech text-white focus:outline-none"
              />
              <input
                type="text"
                value={emailImapHost}
                onChange={(e) => setEmailImapHost(e.target.value)}
                placeholder="IMAP Host (imap.gmail.com)"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] font-mono-tech text-white focus:outline-none"
              />
              <input
                type="text"
                value={emailFromName}
                onChange={(e) => setEmailFromName(e.target.value)}
                placeholder="From Display Name"
                className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-white focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={emailSmtpPort}
                  onChange={(e) => setEmailSmtpPort(e.target.value)}
                  placeholder="SMTP Port"
                  className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] font-mono-tech text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={emailImapPort}
                  onChange={(e) => setEmailImapPort(e.target.value)}
                  placeholder="IMAP Port"
                  className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] font-mono-tech text-white focus:outline-none"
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
