import React, { useState } from "react";
import {
  Battery,
  Camera,
  Cpu,
  FolderOpen,
  HardDrive,
  Laptop,
  Lock,
  Play,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { FileMatch, SystemTelemetry } from "../types";

interface SystemPanelProps {
  telemetry: SystemTelemetry | null;
  shellEnabled: boolean;
  onRefresh: () => Promise<void>;
  onLaunch: (target: string) => Promise<void>;
  onMedia: (action: string, value?: number) => Promise<void>;
  onWindowAction: (action: "focus" | "close", processName: string) => Promise<void>;
  onPowerAction: (action: string) => Promise<{ message?: string }>;
  onSearchFiles: (query: string) => Promise<FileMatch[]>;
  onToggleShell: (enabled: boolean) => Promise<void>;
  onRunShell: (command: string) => Promise<{ allowed: boolean; output: string }>;
}

const QUICK_APPS = [
  { label: "Chrome", target: "chrome" },
  { label: "VS Code", target: "vscode" },
  { label: "Explorer", target: "explorer" },
  { label: "Terminal", target: "terminal" },
  { label: "Calculator", target: "calculator" },
  { label: "Notepad", target: "notepad" },
  { label: "Settings", target: "settings" },
  { label: "Downloads", target: "downloads" },
];

export const SystemPanel: React.FC<SystemPanelProps> = ({
  telemetry,
  shellEnabled,
  onRefresh,
  onLaunch,
  onMedia,
  onWindowAction,
  onPowerAction,
  onSearchFiles,
  onToggleShell,
  onRunShell,
}) => {
  const [launchInput, setLaunchInput] = useState("");
  const [volume, setVolume] = useState(50);
  const [brightness, setBrightness] = useState(75);
  const [fileQuery, setFileQuery] = useState("");
  const [fileResults, setFileResults] = useState<FileMatch[]>([]);
  const [shellCmd, setShellCmd] = useState("");
  const [shellOut, setShellOut] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const runAction = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true);
    setNotice("");
    try {
      await fn();
      if (okMsg) setNotice(okMsg);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto pr-1">
      {/* Telemetry Banner */}
      <div className="rounded-xl border border-sky-500/25 bg-slate-950/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Laptop className="h-4 w-4 shrink-0 text-sky-400" />
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-bold tracking-wider text-sky-200">
                {telemetry?.hostname || "WINDOWS HOST"}
              </p>
              <p className="truncate font-mono-tech text-[10px] text-slate-400">
                {telemetry
                  ? `${telemetry.username} • ${telemetry.cpuCores} cores • Up ${telemetry.uptimeHours}h`
                  : "Reading laptop telemetry..."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() =>
                runAction(async () => {
                  const res = await onPowerAction("screenshot");
                  if (res?.message) setNotice(res.message);
                })
              }
              className="rounded-lg bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
              title="Take screenshot"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => runAction(() => onPowerAction("lock").then(() => {}), "Locked.")}
              className="rounded-lg bg-white/5 p-1.5 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300"
              title="Lock laptop"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => runAction(onRefresh)}
              disabled={busy}
              className="rounded-lg border border-sky-500/35 bg-sky-500/15 p-1.5 text-sky-200 hover:bg-sky-500/25"
              title="Refresh telemetry"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {telemetry && (
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10px] font-mono-tech">
            <div className="rounded-lg bg-slate-900/75 p-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3 text-sky-400" /> CPU
                </span>
                <span className="text-white">{telemetry.cpuUsagePercent}%</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${telemetry.cpuUsagePercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-lg bg-slate-900/75 p-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>RAM</span>
                <span className="text-white">{telemetry.ramPercent}%</span>
              </div>
              <p className="mt-0.5 text-[9px] text-slate-400">
                {telemetry.ramUsedGB}/{telemetry.ramTotalGB} GB
              </p>
            </div>

            <div className="rounded-lg bg-slate-900/75 p-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="inline-flex items-center gap-1">
                  {telemetry.batteryPercent !== null ? (
                    <Battery className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <HardDrive className="h-3 w-3 text-amber-400" />
                  )}
                  {telemetry.batteryPercent !== null ? "BATT" : "DISK"}
                </span>
                <span className="text-white">
                  {telemetry.batteryPercent !== null
                    ? `${telemetry.batteryPercent}%`
                    : `${telemetry.diskFreeGB ?? "-"}G`}
                </span>
              </div>
              <p className="mt-0.5 text-[9px] text-slate-400">
                {telemetry.batteryPercent !== null
                  ? telemetry.batteryCharging
                    ? "Charging"
                    : "On Battery"
                  : `${telemetry.diskFreeGB ?? "-"}/${telemetry.diskTotalGB ?? "-"} GB free`}
              </p>
            </div>
          </div>
        )}

        {notice && (
          <p className="mt-2 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] text-sky-200">
            {notice}
          </p>
        )}
      </div>

      {/* App Launcher */}
      <div className="space-y-2 rounded-xl border border-white/8 bg-slate-900/50 p-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!launchInput.trim()) return;
            const t = launchInput.trim();
            runAction(async () => {
              await onLaunch(t);
              setLaunchInput("");
            }, `Launched ${t}`);
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={launchInput}
            onChange={(e) => setLaunchInput(e.target.value)}
            placeholder="Open app, folder, or URL (chrome, code, youtube.com)..."
            className="flex-1 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-500/20 px-3 py-1.5 text-[11px] font-semibold text-sky-200 ring-1 ring-sky-500/40 hover:bg-sky-500/30"
          >
            Launch
          </button>
        </form>
        <div className="flex flex-wrap gap-1">
          {QUICK_APPS.map((a) => (
            <button
              key={a.target}
              onClick={() => runAction(() => onLaunch(a.target), `Opened ${a.label}`)}
              className="rounded-md border border-white/8 bg-white/5 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white"
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {/* Volume, Media & Brightness */}
      <div className="space-y-2 rounded-xl border border-white/8 bg-slate-900/50 p-2.5">
        <div className="flex items-center gap-2">
          <button
            onClick={() => runAction(() => onMedia("mute"), "Toggled mute")}
            className="rounded-lg bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
            title="Mute / Unmute"
          >
            <VolumeX className="h-3.5 w-3.5" />
          </button>
          <Volume2 className="h-3.5 w-3.5 text-sky-400" />
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            onMouseUp={() => runAction(() => onMedia("set_volume", volume))}
            onTouchEnd={() => runAction(() => onMedia("set_volume", volume))}
            className="flex-1 accent-sky-400"
          />
          <span className="w-8 text-right font-mono-tech text-[10px] text-slate-300">
            {volume}%
          </span>
          <div className="flex items-center gap-1 border-l border-white/10 pl-2">
            <button
              onClick={() => runAction(() => onMedia("prev_track"))}
              className="rounded p-1 text-slate-300 hover:bg-white/10"
              title="Previous track"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => runAction(() => onMedia("play_pause"))}
              className="rounded p-1 text-slate-300 hover:bg-white/10"
              title="Play / Pause"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => runAction(() => onMedia("next_track"))}
              className="rounded p-1 text-slate-300 hover:bg-white/10"
              title="Next track"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-[10px] font-mono-tech text-slate-400">BRIGHTNESS</span>
          <input
            type="range"
            min={10}
            max={100}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            onMouseUp={() => runAction(() => onMedia("brightness", brightness))}
            onTouchEnd={() => runAction(() => onMedia("brightness", brightness))}
            className="flex-1 accent-amber-400"
          />
          <span className="w-8 text-right font-mono-tech text-[10px] text-slate-300">
            {brightness}%
          </span>
        </div>
      </div>

      {/* File Search */}
      <div className="space-y-1.5 rounded-xl border border-white/8 bg-slate-900/50 p-2.5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!fileQuery.trim()) return;
            const res = await onSearchFiles(fileQuery.trim());
            setFileResults(res);
          }}
          className="flex gap-1.5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={fileQuery}
              onChange={(e) => setFileQuery(e.target.value)}
              placeholder="Find file in Desktop / Downloads / Documents..."
              className="w-full rounded-lg border border-white/10 bg-slate-950/75 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/15"
          >
            Find
          </button>
        </form>
        {fileResults.length > 0 && (
          <div className="max-h-28 space-y-1 overflow-y-auto">
            {fileResults.map((f) => (
              <button
                key={f.path}
                onClick={() => runAction(() => onLaunch(f.path), `Opened ${f.name}`)}
                className="flex w-full items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2 py-1 text-left text-[11px] hover:bg-sky-500/15"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-slate-200">
                  <FolderOpen className="h-3 w-3 shrink-0 text-sky-400" />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="shrink-0 font-mono-tech text-[10px] text-slate-500">
                  {f.sizeKB} KB
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Open Windows */}
      {telemetry && telemetry.openWindows.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-white/8 bg-slate-900/50 p-2.5">
          <p className="text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
            Running Windows ({telemetry.openWindows.length})
          </p>
          <div className="max-h-28 space-y-1 overflow-y-auto">
            {telemetry.openWindows.map((w) => (
              <div
                key={`${w.pid}-${w.title}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2 py-1 text-[11px]"
              >
                <button
                  onClick={() =>
                    runAction(() => onWindowAction("focus", w.processName), `Focused ${w.processName}`)
                  }
                  className="min-w-0 flex-1 truncate text-left text-slate-200 hover:text-sky-300"
                  title={w.title}
                >
                  <span className="font-mono-tech text-sky-400">{w.processName}</span> — {w.title}
                </button>
                <button
                  onClick={() =>
                    runAction(async () => {
                      await onWindowAction("close", w.processName);
                      await onRefresh();
                    }, `Closed ${w.processName}`)
                  }
                  className="rounded p-0.5 text-slate-500 hover:text-rose-400"
                  title={`Close ${w.processName}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guarded PowerShell Terminal */}
      <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/70 p-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
            <Terminal className="h-3.5 w-3.5 text-sky-400" /> PowerShell Bridge
          </span>
          <button
            onClick={() => onToggleShell(!shellEnabled)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-tech text-[10px] ring-1 transition ${
              shellEnabled
                ? "bg-rose-500/20 text-rose-200 ring-rose-500/45"
                : "bg-emerald-500/15 text-emerald-300 ring-emerald-500/35"
            }`}
          >
            {shellEnabled ? (
              <>
                <ShieldAlert className="h-3 w-3" /> ARMED
              </>
            ) : (
              <>
                <Shield className="h-3 w-3" /> SAFE MODE
              </>
            )}
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!shellCmd.trim()) return;
            const res = await onRunShell(shellCmd.trim());
            setShellOut(res.output);
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={shellCmd}
            onChange={(e) => setShellCmd(e.target.value)}
            placeholder={
              shellEnabled
                ? "Run PowerShell command..."
                : "Arm Shell Access above to run custom PowerShell..."
            }
            className="flex-1 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] font-mono-tech text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!shellEnabled || !shellCmd.trim()}
            className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 disabled:opacity-40"
          >
            Run
          </button>
        </form>

        {shellOut && (
          <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg bg-black/50 p-2 font-mono-tech text-[10px] text-slate-300">
            {shellOut}
          </pre>
        )}
      </div>
    </div>
  );
};
