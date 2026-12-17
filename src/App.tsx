import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Brain,
  Building2,
  Calendar as CalendarIcon,
  Cpu,
  Globe,
  Instagram,
  Laptop,
  Mail,
  Mic,
  MicOff,
  Phone,
  Radio,
  Send,
  Settings,
  Square,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  Youtube,
} from "lucide-react";
import { OrbsCanvas } from "./components/OrbsCanvas";
import { YouTubePanel } from "./components/YouTubePanel";
import { CalendarPanel } from "./components/CalendarPanel";
import { CallsPanel } from "./components/CallsPanel";
import { StocksPanel } from "./components/StocksPanel";
import { MemoryPanel } from "./components/MemoryPanel";
import { InstagramPanel } from "./components/InstagramPanel";
import { B2BPanel } from "./components/B2BPanel";
import { EmailPanel } from "./components/EmailPanel";
import { SystemPanel } from "./components/SystemPanel";
import { SettingsModal } from "./components/SettingsModal";
import { useVoiceEngine } from "./hooks/useVoiceEngine";
import type {
  ActiveCallSession,
  B2BLead,
  B2BPlatform,
  CalendarEvent,
  CallLog,
  ChatMessage,
  Contact,
  EmailMessage,
  InstagramOverview,
  MemoryItem,
  ModuleId,
  OrbState,
  PublicConfig,
  StockQuote,
  SystemTelemetry,
  YouTubeVideo,
} from "./types";

const MODULE_TABS: Array<{
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { id: "youtube", label: "YouTube", icon: Youtube, accent: "text-rose-400" },
  { id: "calendar", label: "Calendar", icon: CalendarIcon, accent: "text-cyan-400" },
  { id: "calls", label: "Calls", icon: Phone, accent: "text-emerald-400" },
  { id: "stocks", label: "Stocks", icon: TrendingUp, accent: "text-amber-400" },
  { id: "memory", label: "Memory", icon: Brain, accent: "text-blue-400" },
  { id: "instagram", label: "Insta", icon: Instagram, accent: "text-pink-400" },
  { id: "indiamart", label: "IndiaMART", icon: Building2, accent: "text-teal-400" },
  { id: "tradeindia", label: "TradeIN", icon: Globe, accent: "text-orange-400" },
  { id: "email", label: "Email", icon: Mail, accent: "text-indigo-400" },
  { id: "system", label: "Laptop", icon: Laptop, accent: "text-sky-400" },
];

const QUICK_PROMPTS = [
  "Open Chrome",
  "Check laptop CPU and battery",
  "Check NVDA stock",
  "Play synthwave on YouTube",
  "Check my email inbox",
];

export function App() {
  const [config, setConfig] = useState<PublicConfig>({
    brainProvider: "auto",
    geminiConfigured: false,
    geminiModel: "gemini-3.5-flash-lite",
    omnirouteBaseUrl: "http://localhost:20128/v1",
    omnirouteModel: "auto",
    omnirouteApiKeySet: false,
    freellmapiBaseUrl: "http://127.0.0.1:31415/v1",
    freellmapiModel: "auto",
    freellmapiApiKeySet: false,
    ollamaBaseUrl: "http://localhost:11434/v1",
    ollamaModel: "llama3.2",
    elevenLabsConfigured: false,
    elevenLabsVoiceId: "JBFqnCBsd6RMkjVDRZzb",
    elevenLabsModelId: "eleven_flash_v2_5",
    youtubeApiConfigured: false,
    twilioConfigured: false,
    twilioPhoneNumber: "",
  });
  const [lastEngine, setLastEngine] = useState<string>("");

  const [activeModule, setActiveModule] = useState<ModuleId>("stocks");
  const [pulsingNode, setPulsingNode] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Module states
  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideo[]>([]);
  const [activeVideo, setActiveVideo] = useState<YouTubeVideo | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [quotes, setQuotes] = useState<StockQuote[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [instagram, setInstagram] = useState<InstagramOverview>({
    connected: false,
    profile: null,
    media: [],
    drafts: [],
  });
  const [indiamartLeads, setIndiamartLeads] = useState<B2BLead[]>([]);
  const [tradeindiaLeads, setTradeindiaLeads] = useState<B2BLead[]>([]);
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadAllModules = useCallback(async () => {
    try {
      const [cfgRes, histRes, calRes, callsRes, stocksRes, memRes, igRes, imRes, tiRes, emRes, sysRes] =
        await Promise.all([
          fetch("/api/config").then((r) => r.json()),
          fetch("/api/chat/history").then((r) => r.json()),
          fetch("/api/calendar/events").then((r) => r.json()),
          fetch("/api/calls").then((r) => r.json()),
          fetch("/api/stocks/watchlist").then((r) => r.json()),
          fetch("/api/memories").then((r) => r.json()),
          fetch("/api/instagram").then((r) => r.json()),
          fetch("/api/b2b/indiamart/leads").then((r) => r.json()),
          fetch("/api/b2b/tradeindia/leads").then((r) => r.json()),
          fetch("/api/email").then((r) => r.json()),
          fetch("/api/system/telemetry").then((r) => r.json()),
        ]);
      setConfig(cfgRes);
      setMessages(histRes.messages || []);
      setEvents(calRes.events || []);
      setContacts(callsRes.contacts || []);
      setCallLogs(callsRes.logs || []);
      setQuotes(stocksRes.quotes || []);
      setMemories(memRes.memories || []);
      setInstagram(igRes);
      setIndiamartLeads(imRes.leads || []);
      setTradeindiaLeads(tiRes.leads || []);
      setEmails(emRes.emails || []);
      if (sysRes.telemetry) setTelemetry(sysRes.telemetry);
    } catch (err) {
      console.error("Failed loading initial telemetry:", err);
    }
  }, []);

  useEffect(() => {
    loadAllModules();
    const t = window.setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, [loadAllModules]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const sendCommandRef = useRef<(text: string) => Promise<void>>(async () => {});

  const voice = useVoiceEngine({
    elevenLabsConfigured: config.elevenLabsConfigured,
    voiceMuted,
    wakeWordEnabled,
    onTranscriptFinal: (text) => {
      sendCommandRef.current(text);
    },
  });

  const pulseSatellite = useCallback((node: string) => {
    setPulsingNode(node);
    window.setTimeout(() => setPulsingNode(null), 2400);
  }, []);

  const refreshModuleData = useCallback(async (mod?: ModuleId) => {
    if (!mod || mod === "calendar") {
      fetch("/api/calendar/events")
        .then((r) => r.json())
        .then((d) => setEvents(d.events || []))
        .catch(() => {});
    }
    if (!mod || mod === "calls") {
      fetch("/api/calls")
        .then((r) => r.json())
        .then((d) => {
          setContacts(d.contacts || []);
          setCallLogs(d.logs || []);
        })
        .catch(() => {});
    }
    if (!mod || mod === "stocks") {
      fetch("/api/stocks/watchlist")
        .then((r) => r.json())
        .then((d) => setQuotes(d.quotes || []))
        .catch(() => {});
    }
    if (!mod || mod === "memory") {
      fetch("/api/memories")
        .then((r) => r.json())
        .then((d) => setMemories(d.memories || []))
        .catch(() => {});
    }
    if (!mod || mod === "instagram") {
      fetch("/api/instagram")
        .then((r) => r.json())
        .then((d) => setInstagram(d))
        .catch(() => {});
    }
    if (!mod || mod === "indiamart") {
      fetch("/api/b2b/indiamart/leads")
        .then((r) => r.json())
        .then((d) => setIndiamartLeads(d.leads || []))
        .catch(() => {});
    }
    if (!mod || mod === "tradeindia") {
      fetch("/api/b2b/tradeindia/leads")
        .then((r) => r.json())
        .then((d) => setTradeindiaLeads(d.leads || []))
        .catch(() => {});
    }
    if (!mod || mod === "email") {
      fetch("/api/email")
        .then((r) => r.json())
        .then((d) => setEmails(d.emails || []))
        .catch(() => {});
    }
    if (!mod || mod === "system") {
      fetch("/api/system/telemetry")
        .then((r) => r.json())
        .then((d) => d.telemetry && setTelemetry(d.telemetry))
        .catch(() => {});
    }
  }, []);

  const handleDialTarget = useCallback(
    async (target: string, message?: string) => {
      const res = await fetch("/api/calls/dial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, message }),
      }).then((r) => r.json());
      if (res.callLog) {
        setActiveCall({
          id: res.callLog.id,
          contactName: res.callLog.contact_name,
          phone: res.callLog.phone,
          mode: res.mode,
          status: res.callLog.status,
          startedAt: Date.now(),
          brief: res.callLog.notes,
        });
        await refreshModuleData("calls");
      }
    },
    [refreshModuleData]
  );

  const sendCommand = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isThinking) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInputText("");
      setIsThinking(true);

      try {
        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || "Neural link error");
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          engine: data.engine,
          model: data.model,
          toolCalls: data.toolTraces || [],
          createdAt: new Date().toISOString(),
        };
        if (data.engine) {
          setLastEngine(
            data.model ? `${data.engine.toUpperCase()} (${data.model})` : data.engine.toUpperCase()
          );
        }
        setMessages((prev) => [...prev, assistantMsg]);

        // Apply HUD side effects
        const fx = data.uiEffects || {};
        if (fx.activeModule) {
          setActiveModule(fx.activeModule);
          pulseSatellite(fx.activeModule);
        }
        if (fx.youtubeVideos) setYoutubeVideos(fx.youtubeVideos);
        if (fx.playVideo) setActiveVideo(fx.playVideo);
        if (fx.stockQuotes) setQuotes(fx.stockQuotes);
        if (fx.activeCall) {
          setActiveCall({
            ...fx.activeCall,
            startedAt: Date.now(),
          });
        }
        await refreshModuleData(fx.activeModule);

        // Speak response via ElevenLabs (or browser fallback)
        voice.speak(data.reply);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to reach Ultron server";
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: `Subroutine fault: ${msg}`,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsThinking(false);
      }
    },
    [isThinking, pulseSatellite, refreshModuleData, voice]
  );

  sendCommandRef.current = sendCommand;

  const orbState: OrbState = activeCall
    ? "calling"
    : voice.isSpeaking
      ? "speaking"
      : isThinking
        ? "thinking"
        : voice.isListening
          ? "listening"
          : "idle";

  const visibleModuleTabs =
    config.visibleOrbs && config.visibleOrbs.some((id) => MODULE_TABS.some((t) => t.id === id))
      ? MODULE_TABS.filter((t) => config.visibleOrbs!.includes(t.id))
      : MODULE_TABS;

  useEffect(() => {
    if (!visibleModuleTabs.some((t) => t.id === activeModule) && visibleModuleTabs[0]) {
      setActiveModule(visibleModuleTabs[0].id);
    }
  }, [activeModule, visibleModuleTabs]);

  const handleCoreOrbClick = () => {
    if (voice.isSpeaking) {
      voice.stopSpeaking();
      return;
    }
    if (voice.isListening) {
      voice.stopListening();
    } else {
      voice.startListening(wakeWordEnabled);
    }
  };

  const toggleWakeWord = () => {
    const next = !wakeWordEnabled;
    setWakeWordEnabled(next);
    if (next) {
      voice.startListening(true);
    } else {
      voice.stopListening();
    }
  };

  const handleClearChat = async () => {
    await fetch("/api/chat/history", { method: "DELETE" });
    setMessages([]);
  };

  return (
    <div className="hud-grid-bg flex min-h-screen flex-col text-slate-100">
      {/* Top Telemetry Bar */}
      <header className="border-b border-white/8 bg-[#05070e]/85 px-4 py-2.5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 ring-1 ring-rose-500/45">
              <Cpu className="h-5 w-5 text-rose-400" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            </div>
            <div>
              <h1 className="font-display text-base font-extrabold tracking-[0.22em] text-white">
                ULTRON
              </h1>
              <p className="font-mono-tech text-[10px] tracking-widest text-slate-400">
                NEURAL VOICE INTERFACE // {clock}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[10px] ring-1 transition ${
                config.brainProvider !== "auto" || config.geminiConfigured
                  ? "bg-purple-500/15 text-purple-200 ring-purple-500/35"
                  : "bg-amber-500/10 text-amber-300 ring-amber-500/30"
              }`}
              title="Configure Brain Provider (Auto / Gemini / OmniRoute / FreeLLMAPI / Ollama)"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {lastEngine ||
                (config.brainProvider === "auto"
                  ? "BRAIN: AUTO"
                  : `${config.brainProvider.toUpperCase()}`)}
            </button>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[10px] ring-1 ${
                config.elevenLabsConfigured
                  ? "bg-rose-500/15 text-rose-200 ring-rose-500/35"
                  : "bg-slate-800/80 text-slate-300 ring-white/10"
              }`}
            >
              <Volume2 className="h-3 w-3" />
              {config.elevenLabsConfigured ? "ELEVENLABS" : "WEB SPEECH"}
            </span>

            <button
              onClick={toggleWakeWord}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono-tech text-[10px] ring-1 transition ${
                wakeWordEnabled
                  ? "bg-cyan-500/20 text-cyan-200 ring-cyan-400/50"
                  : "bg-white/5 text-slate-400 ring-white/10 hover:bg-white/10"
              }`}
              title="Say 'Ultron ...' hands-free"
            >
              <Radio className={`h-3 w-3 ${wakeWordEnabled ? "animate-pulse" : ""}`} />
              WAKE WORD {wakeWordEnabled ? "ON" : "OFF"}
            </button>

            <button
              onClick={() => {
                setVoiceMuted((m) => !m);
                if (!voiceMuted) voice.stopSpeaking();
              }}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10"
              title={voiceMuted ? "Unmute Ultron voice" : "Mute Ultron voice"}
            >
              {voiceMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
            >
              <Settings className="h-3.5 w-3.5" /> Keys & Voice
            </button>
          </div>
        </div>
      </header>

      {/* Main Command Bridge */}
      <main className="mx-auto grid w-full max-w-[1500px] flex-1 gap-4 p-4 lg:grid-cols-12">
        {/* Left/Center: Futuristic Orbs Stage + Command Stream */}
        <section className="flex flex-col gap-4 lg:col-span-7">
          {/* Orbs Visualizer Stage */}
          <div className="hud-panel hud-panel-crimson relative flex h-[390px] flex-col overflow-hidden rounded-2xl sm:h-[430px]">
            <div className="pointer-events-none absolute left-4 top-3 z-10 flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-rose-400" />
              <span className="font-mono-tech text-[11px] uppercase tracking-widest text-slate-300">
                STATE:{" "}
                <span className="font-semibold text-white">{orbState.toUpperCase()}</span>
              </span>
            </div>

            <div className="pointer-events-none absolute right-4 top-3 z-10 font-mono-tech text-[10px] text-slate-400">
              CLICK ORBS TO COMMAND OR SWITCH MODULES
            </div>

            <div className="h-full w-full">
              <OrbsCanvas
                orbState={orbState}
                audioLevel={voice.audioLevel}
                activeModule={activeModule}
                visibleOrbs={config.visibleOrbs}
                pulsingNode={pulsingNode}
                onSelectModule={(mod) => setActiveModule(mod)}
                onCoreClick={handleCoreOrbClick}
              />
            </div>

            {/* Live Transcript / Voice Error Overlay */}
            {(voice.interimText || voice.isListening || voice.voiceError) && (
              <div
                className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs backdrop-blur-md ${
                  voice.voiceError
                    ? "border-rose-400/50 bg-rose-950/85 text-rose-200"
                    : "border-cyan-400/40 bg-slate-950/85 text-cyan-200"
                }`}
              >
                {voice.voiceError ||
                  voice.interimText ||
                  (wakeWordEnabled
                    ? 'Listening for "Ultron..."'
                    : "Listening — speak your command...")}
              </div>
            )}
          </div>

          {/* Conversation Stream & Input Deck */}
          <div className="hud-panel flex flex-1 flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendCommand(q)}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-white"
                  >
                    {q}
                  </button>
                ))}
              </div>
              {messages.length > 0 && (
                <button
                  onClick={handleClearChat}
                  className="ml-2 shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-rose-300"
                  title="Clear conversation"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-[250px] min-h-[170px] flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-400">
                  <p className="font-display text-sm tracking-wider text-slate-200">
                    SYSTEMS NOMINAL
                  </p>
                  <p className="mt-1 max-w-md text-slate-400">
                    Tap the central orb or microphone to speak, or enter a directive below.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-cyan-500/15 text-cyan-50 ring-1 ring-cyan-500/30"
                          : "bg-slate-900/80 text-slate-100 ring-1 ring-white/10"
                      }`}
                    >
                      <p>{m.content}</p>
                      {m.toolCalls && m.toolCalls.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/8 pt-2">
                          {m.toolCalls.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => t.module && setActiveModule(t.module)}
                              className="rounded-md bg-white/5 px-2 py-0.5 font-mono-tech text-[10px] text-rose-300 ring-1 ring-rose-500/25 hover:bg-rose-500/15"
                            >
                              {t.name}: {t.resultSummary}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {isThinking && (
                <div className="flex items-center gap-2 text-xs font-mono-tech text-purple-300">
                  <span className="h-2 w-2 animate-ping rounded-full bg-purple-400" />
                  ULTRON IS SYNTHESIZING RESPONSE...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendCommand(inputText);
              }}
              className="flex items-center gap-2 border-t border-white/8 bg-slate-950/60 p-3"
            >
              {voice.speechSupported && (
                <button
                  type="button"
                  onClick={handleCoreOrbClick}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                    voice.isListening
                      ? "bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)]"
                      : "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30"
                  }`}
                  title={voice.isListening ? "Stop listening" : "Speak to Ultron"}
                >
                  {voice.isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}

              {voice.isSpeaking && (
                <button
                  type="button"
                  onClick={voice.stopSpeaking}
                  className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-500/40"
                >
                  <Square className="h-3 w-3 fill-current" /> Stop
                </button>
              )}

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Issue a directive to Ultron..."
                className="h-10 flex-1 rounded-xl border border-white/10 bg-slate-900/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-rose-500/60 focus:outline-none"
              />

              <button
                type="submit"
                disabled={isThinking || !inputText.trim()}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-4 text-xs font-semibold text-white shadow-[0_0_18px_rgba(244,63,94,0.35)] transition hover:bg-rose-400 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </div>
        </section>

        {/* Right: Orbit-Linked Capability Module Dock */}
        <aside className="hud-panel flex h-[700px] flex-col overflow-hidden rounded-2xl lg:col-span-5 lg:h-[calc(100vh-92px)]">
          <div className="flex flex-wrap gap-1 border-b border-white/8 bg-slate-950/60 p-1.5">
            {visibleModuleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeModule === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveModule(tab.id)}
                  className={`flex min-w-[68px] flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-mono-tech uppercase transition ${
                    active
                      ? "bg-white/10 text-white shadow-inner ring-1 ring-white/15"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? tab.accent : ""}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-hidden p-4">
            {activeModule === "youtube" && (
              <YouTubePanel
                videos={youtubeVideos}
                activeVideo={activeVideo}
                onSearch={async (q) => {
                  const res = await fetch(
                    `/api/youtube/search?q=${encodeURIComponent(q)}`
                  ).then((r) => r.json());
                  setYoutubeVideos(res.videos || []);
                }}
                onPlayVideo={(v) => setActiveVideo(v)}
              />
            )}

            {activeModule === "calendar" && (
              <CalendarPanel
                events={events}
                onCreateEvent={async (payload) => {
                  await fetch("/api/calendar/events", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  await refreshModuleData("calendar");
                }}
                onDeleteEvent={async (id) => {
                  await fetch(`/api/calendar/events/${id}`, { method: "DELETE" });
                  await refreshModuleData("calendar");
                }}
              />
            )}

            {activeModule === "calls" && (
              <CallsPanel
                contacts={contacts}
                logs={callLogs}
                activeCall={activeCall}
                twilioConfigured={config.twilioConfigured}
                onDial={handleDialTarget}
                onEndCall={async () => {
                  if (!activeCall) return;
                  const durationSec = Math.floor(
                    (Date.now() - activeCall.startedAt) / 1000
                  );
                  await fetch(`/api/calls/${activeCall.id}/end`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ durationSec }),
                  });
                  setActiveCall(null);
                  await refreshModuleData("calls");
                }}
                onAddContact={async (c) => {
                  await fetch("/api/calls/contacts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(c),
                  });
                  await refreshModuleData("calls");
                }}
                onDeleteContact={async (id) => {
                  await fetch(`/api/calls/contacts/${id}`, { method: "DELETE" });
                  await refreshModuleData("calls");
                }}
              />
            )}

            {activeModule === "stocks" && (
              <StocksPanel
                quotes={quotes}
                onRefresh={() => refreshModuleData("stocks")}
                onAddSymbol={async (symbol) => {
                  await fetch("/api/stocks/watchlist", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ symbol }),
                  });
                  await refreshModuleData("stocks");
                }}
                onRemoveSymbol={async (symbol) => {
                  await fetch(`/api/stocks/watchlist/${encodeURIComponent(symbol)}`, {
                    method: "DELETE",
                  });
                  await refreshModuleData("stocks");
                }}
              />
            )}

            {activeModule === "memory" && (
              <MemoryPanel
                memories={memories}
                onAddMemory={async (payload) => {
                  await fetch("/api/memories", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  await refreshModuleData("memory");
                }}
                onDeleteMemory={async (id) => {
                  await fetch(`/api/memories/${id}`, { method: "DELETE" });
                  await refreshModuleData("memory");
                }}
              />
            )}

            {activeModule === "instagram" && (
              <InstagramPanel
                overview={instagram}
                onRefresh={() => refreshModuleData("instagram")}
                onCreateDraft={async (payload) => {
                  await fetch("/api/instagram/drafts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  await refreshModuleData("instagram");
                }}
                onPublishPost={async (payload) => {
                  const res = await fetch("/api/instagram/publish", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Publish failed");
                  await refreshModuleData("instagram");
                }}
                onDeleteDraft={async (id) => {
                  await fetch(`/api/instagram/drafts/${id}`, { method: "DELETE" });
                  await refreshModuleData("instagram");
                }}
                onReplyComment={async (mediaId, message) => {
                  await fetch(`/api/instagram/media/${encodeURIComponent(mediaId)}/comments`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ message }),
                  });
                  await refreshModuleData("instagram");
                }}
              />
            )}
            {(activeModule === "indiamart" || activeModule === "tradeindia") && (() => {
              const platform: B2BPlatform = activeModule;
              const isIm = platform === "indiamart";
              return (
                <B2BPanel
                  platform={platform}
                  configured={Boolean(
                    isIm ? config.indiamartConfigured : config.tradeindiaConfigured
                  )}
                  leads={isIm ? indiamartLeads : tradeindiaLeads}
                  onSync={async () => {
                    const res = await fetch(`/api/b2b/${platform}/sync`, {
                      method: "POST",
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "Sync failed");
                    await refreshModuleData(platform);
                    return data;
                  }}
                  onAddLead={async (payload) => {
                    await fetch(`/api/b2b/${platform}/leads`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(payload),
                    });
                    await refreshModuleData(platform);
                  }}
                  onUpdateStatus={async (id, status) => {
                    await fetch(`/api/b2b/leads/${id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status }),
                    });
                    await refreshModuleData(platform);
                  }}
                  onDeleteLead={async (id) => {
                    await fetch(`/api/b2b/leads/${id}`, { method: "DELETE" });
                    await refreshModuleData(platform);
                  }}
                  onCallLead={async (target, brief) => {
                    await handleDialTarget(target, brief);
                    setActiveModule("calls");
                  }}
                />
              );
            })()}

            {activeModule === "email" && (
              <EmailPanel
                emails={emails}
                configured={Boolean(config.emailConfigured)}
                emailUser={config.emailUser}
                onSyncInbox={async () => {
                  const res = await fetch("/api/email/sync", { method: "POST" });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Sync failed");
                  await refreshModuleData("email");
                  return data;
                }}
                onSendEmail={async (payload) => {
                  const res = await fetch("/api/email/send", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Send failed");
                  await refreshModuleData("email");
                  return data;
                }}
                onSaveDraft={async (payload) => {
                  await fetch("/api/email/draft", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  });
                  await refreshModuleData("email");
                }}
                onMarkRead={async (id) => {
                  await fetch(`/api/email/${id}/read`, { method: "POST" });
                  await refreshModuleData("email");
                }}
                onDeleteEmail={async (id) => {
                  await fetch(`/api/email/${id}`, { method: "DELETE" });
                  await refreshModuleData("email");
                }}
              />
            )}

            {activeModule === "system" && (
              <SystemPanel
                telemetry={telemetry}
                shellEnabled={Boolean(config.systemShellEnabled)}
                onRefresh={() => refreshModuleData("system")}
                onLaunch={async (target) => {
                  const res = await fetch("/api/system/launch", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ target }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Launch failed");
                }}
                onMedia={async (action, value) => {
                  const res = await fetch("/api/system/media", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action, value }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Media action failed");
                }}
                onWindowAction={async (action, processName) => {
                  const res = await fetch("/api/system/window", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action, processName }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Window action failed");
                }}
                onPowerAction={async (action) => {
                  const res = await fetch("/api/system/power", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Power action failed");
                  return data;
                }}
                onSearchFiles={async (query) => {
                  const data = await fetch(
                    `/api/system/files?q=${encodeURIComponent(query)}`
                  ).then((r) => r.json());
                  return data.files || [];
                }}
                onToggleShell={async (enabled) => {
                  const updated = await fetch("/api/config", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      SYSTEM_SHELL_ENABLED: enabled ? "true" : "false",
                    }),
                  }).then((r) => r.json());
                  setConfig(updated);
                }}
                onRunShell={async (command) => {
                  const res = await fetch("/api/system/shell", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ command }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || "Command failed");
                  return data;
                }}
              />
            )}
          </div>
        </aside>
      </main>

      <SettingsModal
        open={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSave={async (updates) => {
          const updated = await fetch("/api/config", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updates),
          }).then((r) => r.json());
          setConfig(updated);
        }}
        onTestVoice={(txt) => voice.speak(txt)}
      />
    </div>
  );
}

export default App;
