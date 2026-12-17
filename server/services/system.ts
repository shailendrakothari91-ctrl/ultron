import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getConfig } from "../config.js";

const execFileAsync = promisify(execFile);

export interface SystemTelemetry {
  hostname: string;
  username: string;
  platform: string;
  release: string;
  uptimeHours: number;
  cpuModel: string;
  cpuCores: number;
  cpuUsagePercent: number;
  ramUsedGB: number;
  ramTotalGB: number;
  ramPercent: number;
  diskFreeGB: number | null;
  diskTotalGB: number | null;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
  openWindows: Array<{ pid: number; processName: string; title: string }>;
}

export interface FileMatch {
  name: string;
  path: string;
  sizeKB: number;
  modifiedAt: string;
}

async function runPowerShell(script: string, timeoutMs = 10000): Promise<string> {
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
      { timeout: timeoutMs, windowsHide: true }
    );
    return (stdout || "").trim();
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const cleaned = raw
      .replace(/#< CLIXML[\s\S]*$/m, "")
      .replace(/^Command failed:.*$/m, "")
      .trim();
    throw new Error(cleaned || "PowerShell command failed");
  }
}

function measureCpuUsage(): Promise<number> {
  const snap = () =>
    os.cpus().reduce(
      (acc, c) => {
        const t = c.times;
        const total = t.user + t.nice + t.sys + t.idle + t.irq;
        return { idle: acc.idle + t.idle, total: acc.total + total };
      },
      { idle: 0, total: 0 }
    );
  const start = snap();
  return new Promise((resolve) => {
    setTimeout(() => {
      const end = snap();
      const totalDiff = end.total - start.total || 1;
      const idleDiff = end.idle - start.idle;
      const pct = Math.max(0, Math.min(100, Math.round(((totalDiff - idleDiff) / totalDiff) * 100)));
      resolve(pct);
    }, 180);
  });
}

export async function getSystemTelemetry(): Promise<SystemTelemetry> {
  const cpus = os.cpus();
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const usedBytes = totalBytes - freeBytes;

  let diskFreeGB: number | null = null;
  let diskTotalGB: number | null = null;
  try {
    const drive = process.platform === "win32" ? "C:\\" : "/";
    const st = fs.statfsSync(drive);
    diskTotalGB = Number(((st.blocks * st.bsize) / 1e9).toFixed(1));
    diskFreeGB = Number(((st.bfree * st.bsize) / 1e9).toFixed(1));
  } catch {
    // ignore
  }

  let batteryPercent: number | null = null;
  let batteryCharging: boolean | null = null;
  let openWindows: Array<{ pid: number; processName: string; title: string }> = [];

  if (process.platform === "win32") {
    try {
      const raw = await runPowerShell(
        `
        Add-Type -AssemblyName System.Windows.Forms
        $ps = [System.Windows.Forms.SystemInformation]::PowerStatus
        $batt = if ($ps.BatteryChargeStatus -ne 'NoSystemBattery') { [math]::Round($ps.BatteryLifePercent * 100) } else { $null }
        $chg = ($ps.PowerLineStatus -eq 'Online')
        $wins = @(Get-Process | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle.Trim() -ne '' } | Select-Object -First 20 Id, ProcessName, MainWindowTitle)
        @{ battery = $batt; charging = $chg; windows = $wins } | ConvertTo-Json -Depth 3 -Compress
        `,
        6000
      );
      if (raw) {
        const parsed = JSON.parse(raw) as {
          battery?: number | null;
          charging?: boolean | null;
          windows?:
            | Array<{ Id: number; ProcessName: string; MainWindowTitle: string }>
            | { Id: number; ProcessName: string; MainWindowTitle: string };
        };
        if (typeof parsed.battery === "number") batteryPercent = parsed.battery;
        if (typeof parsed.charging === "boolean") batteryCharging = parsed.charging;
        const winArr = Array.isArray(parsed.windows)
          ? parsed.windows
          : parsed.windows
            ? [parsed.windows]
            : [];
        openWindows = winArr.map((w) => ({
          pid: w.Id,
          processName: w.ProcessName,
          title: w.MainWindowTitle,
        }));
      }
    } catch {
      // non-fatal
    }
  }

  const cpuUsagePercent = await measureCpuUsage();

  return {
    hostname: os.hostname(),
    username: os.userInfo().username,
    platform: os.platform(),
    release: os.release(),
    uptimeHours: Number((os.uptime() / 3600).toFixed(1)),
    cpuModel: cpus[0]?.model || "CPU",
    cpuCores: cpus.length,
    cpuUsagePercent,
    ramUsedGB: Number((usedBytes / 1e9).toFixed(1)),
    ramTotalGB: Number((totalBytes / 1e9).toFixed(1)),
    ramPercent: Math.round((usedBytes / totalBytes) * 100),
    diskFreeGB,
    diskTotalGB,
    batteryPercent,
    batteryCharging,
    openWindows,
  };
}

const APP_ALIASES: Record<string, string> = {
  chrome: "chrome.exe",
  "google chrome": "chrome.exe",
  edge: "msedge.exe",
  "microsoft edge": "msedge.exe",
  vscode: "code",
  "vs code": "code",
  code: "code",
  notepad: "notepad.exe",
  calculator: "calc.exe",
  calc: "calc.exe",
  explorer: "explorer.exe",
  "file explorer": "explorer.exe",
  files: "explorer.exe",
  terminal: "wt.exe",
  powershell: "powershell.exe",
  cmd: "cmd.exe",
  "task manager": "taskmgr.exe",
  taskmgr: "taskmgr.exe",
  settings: "ms-settings:",
  paint: "mspaint.exe",
  snipping: "ms-screenclip:",
  screenshot: "ms-screenclip:",
  spotify: "spotify:",
  whatsapp: "whatsapp:",
  clock: "ms-clock:",
  camera: "microsoft.windows.camera:",
  store: "ms-windows-store:",
};

const FOLDER_ALIASES: Record<string, string> = {
  desktop: path.join(os.homedir(), "Desktop"),
  downloads: path.join(os.homedir(), "Downloads"),
  documents: path.join(os.homedir(), "Documents"),
  pictures: path.join(os.homedir(), "Pictures"),
  music: path.join(os.homedir(), "Music"),
  videos: path.join(os.homedir(), "Videos"),
  home: os.homedir(),
};

export async function launchTarget(rawTarget: string): Promise<{ launched: string }> {
  const clean = rawTarget.trim();
  if (!clean) throw new Error("Application or target is required.");
  if (/[\r\n\0]/.test(clean)) throw new Error("Invalid characters in launch target.");

  const lower = clean.toLowerCase();
  const cfg = getConfig();

  // Block launching raw script files unless Shell Access is explicitly armed
  if (
    !cfg.systemShellEnabled &&
    /\.(ps1|bat|cmd|vbs|vbe|js|jse|wsf|wsh|hta)$/i.test(clean)
  ) {
    throw new Error(
      "Launching script files is blocked in Safe Mode. Arm Shell Access in the Laptop HUD to allow script execution."
    );
  }

  let resolved = APP_ALIASES[lower] || FOLDER_ALIASES[lower] || clean;
  if (/^[a-z0-9-]+\.[a-z]{2,}(\/.*)?$/i.test(clean) && !clean.includes(" ")) {
    resolved = `https://${clean}`;
  }

  // Only allow safe protocols if a URI scheme is present
  if (/^[a-z][a-z0-9+.-]*:/i.test(resolved) && !/^[a-z]:\\/i.test(resolved)) {
    const allowedSchemes =
      /^(https?:|ms-settings:|ms-screenclip:|spotify:|whatsapp:|ms-clock:|microsoft\.windows\.camera:|ms-windows-store:)/i;
    if (!allowedSchemes.test(resolved)) {
      throw new Error("Blocked unsupported URI scheme in launch target.");
    }
  }

  const escaped = resolved.replace(/'/g, "''");
  try {
    await runPowerShell(`Start-Process -FilePath '${escaped}'`, 6000);
  } catch (err) {
    // Fallback for Windows Terminal if wt.exe isn't installed
    if (resolved === "wt.exe") {
      await runPowerShell(`Start-Process -FilePath 'powershell.exe'`, 6000);
      return { launched: "powershell.exe" };
    }
    throw new Error(
      err instanceof Error ? `Could not launch "${clean}": ${err.message}` : `Failed to launch "${clean}"`
    );
  }
  return { launched: resolved };
}

export async function controlMediaAndVolume(opts: {
  action: "mute" | "volume_up" | "volume_down" | "set_volume" | "play_pause" | "next_track" | "prev_track";
  value?: number;
}): Promise<{ message: string }> {
  if (opts.action === "set_volume") {
    const level = Math.max(0, Math.min(100, Math.round(opts.value ?? 50)));
    // Uses CoreAudio IAudioEndpointVolume via tiny C# helper compiled in PowerShell session
    const script = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, out IAudioEndpointVolume ppInterface); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject {}
public class AudioCtrl {
  public static void SetVol(float v) {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
    IMMDevice dev; enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    IAudioEndpointVolume vol; dev.Activate(ref iid, 1, IntPtr.Zero, out vol);
    vol.SetMute(false, Guid.Empty);
    vol.SetMasterVolumeLevelScalar(v, Guid.Empty);
  }
}
"@
[AudioCtrl]::SetVol(${(level / 100).toFixed(2)})
`;
    await runPowerShell(script, 10000);
    return { message: `System volume set to ${level}%.` };
  }

  const vkMap: Record<string, number> = {
    mute: 0xad,
    volume_down: 0xae,
    volume_up: 0xaf,
    next_track: 0xb0,
    prev_track: 0xb1,
    play_pause: 0xb3,
  };
  const vk = vkMap[opts.action];
  if (!vk) throw new Error(`Unsupported media action: ${opts.action}`);
  const repeats = opts.action === "volume_up" || opts.action === "volume_down" ? 4 : 1;

  const keyScript = `
Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public class KeySim {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, int dwFlags, int dwExtraInfo);
  public static void Tap(byte vk) { keybd_event(vk, 0, 0, 0); keybd_event(vk, 0, 2, 0); }
}
"@
1..${repeats} | ForEach-Object { [KeySim]::Tap(${vk}) }
`;
  await runPowerShell(keyScript, 8000);
  return { message: `Executed media action: ${opts.action}.` };
}

export async function setScreenBrightness(percent: number): Promise<{ message: string }> {
  const level = Math.max(5, Math.min(100, Math.round(percent)));
  await runPowerShell(
    `(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1, ${level})`,
    8000
  );
  return { message: `Screen brightness set to ${level}%.` };
}

const WINDOW_ALIASES: Record<string, string[]> = {
  settings: ["systemsettings", "settings", "applicationframehost"],
  setting: ["systemsettings", "settings", "applicationframehost"],
  "windows settings": ["systemsettings", "settings"],
  powershell: ["powershell", "pwsh", "windowspowershell"],
  "power shell": ["powershell", "pwsh", "windowspowershell"],
  "power shall": ["powershell", "pwsh", "windowspowershell"],
  cmd: ["cmd", "windowsterminal", "conhost"],
  "command prompt": ["cmd", "windowsterminal"],
  terminal: ["windowsterminal", "wt", "powershell", "cmd"],
  whatsapp: ["whatsapp.root", "whatsapp", "msedgewebview2"],
  edge: ["msedge"],
  "microsoft edge": ["msedge"],
  chrome: ["chrome"],
  "google chrome": ["chrome"],
  vscode: ["code"],
  "vs code": ["code"],
  code: ["code"],
  notepad: ["notepad"],
  calculator: ["calculatorapp", "calc"],
  calc: ["calculatorapp", "calc"],
  explorer: ["explorer"],
  "file explorer": ["explorer"],
  spotify: ["spotify"],
};

export async function manageWindow(opts: {
  action: "focus" | "close";
  processName: string;
}): Promise<{ message: string; matched?: string[] }> {
  const rawInput = opts.processName.trim();
  const clean = rawInput.replace(/\.exe$/i, "").trim();
  if (!clean) throw new Error("Process or window name is required.");

  const lower = clean.toLowerCase();
  const candidates = Array.from(
    new Set([lower, lower.replace(/\s+/g, ""), ...(WINDOW_ALIASES[lower] || [])])
  );

  // Inspect live open windows + running processes to resolve aliases & window titles accurately
  const rawList = await runPowerShell(
    `@(Get-Process | Select-Object Id, ProcessName, MainWindowHandle, MainWindowTitle) | ConvertTo-Json -Depth 2 -Compress`,
    6000
  );
  const allProcs = (rawList ? JSON.parse(rawList) : []) as Array<{
    Id: number;
    ProcessName: string;
    MainWindowHandle: number;
    MainWindowTitle: string;
  }>;
  const procs = Array.isArray(allProcs) ? allProcs : [allProcs];

  const matched = procs.filter((p) => {
    const pName = (p.ProcessName || "").toLowerCase();
    const pTitle = (p.MainWindowTitle || "").toLowerCase();
    if (p.Id === process.pid) return false; // Never self-terminate Ultron server
    // Avoid killing msedgewebview2 globally unless its window title specifically mentions the target (e.g. WhatsApp)
    if (pName === "msedgewebview2") {
      return pTitle.includes(lower);
    }
    if (pName === "applicationframehost") {
      return pTitle.includes(lower) || (lower.startsWith("setting") && pTitle.includes("settings"));
    }
    return (
      candidates.some((c) => pName === c || pName.includes(c)) ||
      (pTitle.length > 0 && pTitle.includes(lower))
    );
  });

  if (matched.length === 0) {
    const openTitles = procs
      .filter((p) => p.MainWindowTitle && p.MainWindowTitle.trim())
      .slice(0, 12)
      .map((p) => `${p.ProcessName} (${p.MainWindowTitle})`);
    return {
      message: `No running app or window matching "${rawInput}" was found. Open windows: ${
        openTitles.join(", ") || "none"
      }.`,
    };
  }

  if (opts.action === "close") {
    const pids = matched
      .filter((p) => p.MainWindowHandle !== 0 || candidates.includes(p.ProcessName.toLowerCase()))
      .map((p) => p.Id);
    const targetPids = (pids.length > 0 ? pids : matched.map((p) => p.Id)).filter((id) =>
      Number.isInteger(id) && id > 0
    );
    if (targetPids.length === 0) throw new Error("No valid process IDs matched.");
    const pidCsv = targetPids.join(",");
    await runPowerShell(
      `
      foreach ($id in @(${pidCsv})) {
        $proc = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($proc) {
          if ($proc.MainWindowHandle -ne 0) { $null = $proc.CloseMainWindow() }
          Start-Sleep -Milliseconds 180
          if (-not $proc.HasExited) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
        }
      }
      `,
      8000
    );
    const names = Array.from(new Set(matched.map((m) => m.ProcessName)));
    return {
      message: `Closed ${names.join(", ")}.`,
      matched: names,
    };
  }

  const focusTarget = matched.find((m) => m.MainWindowHandle !== 0) || matched[0];
  await runPowerShell(
    `
    $p = Get-Process -Id ${focusTarget.Id} -ErrorAction SilentlyContinue
    if ($p -and $p.MainWindowHandle -ne 0) {
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class Win32 { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow); }'
      [Win32]::ShowWindowAsync($p.MainWindowHandle, 9) | Out-Null
      [Win32]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
    }
    `,
    6000
  );
  return {
    message: `Focused ${focusTarget.ProcessName}${
      focusTarget.MainWindowTitle ? ` (${focusTarget.MainWindowTitle})` : ""
    }.`,
    matched: [focusTarget.ProcessName],
  };
}

export async function takeScreenshot(): Promise<{ path: string }> {
  const dir = path.join(os.homedir(), "Pictures", "Ultron Screenshots");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(
    dir,
    `ultron-${new Date().toISOString().replace(/[:.]/g, "-")}.png`
  );
  const escaped = filePath.replace(/'/g, "''");
  await runPowerShell(
    `
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Drawing
    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
    $bmp.Save('${escaped}', [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
    `,
    8000
  );
  return { path: filePath };
}

export async function powerAction(opts: {
  action: "lock" | "sleep" | "shutdown" | "restart";
  confirm?: boolean;
}): Promise<{ message: string; requiresConfirmation?: boolean }> {
  if (opts.action === "lock") {
    await runPowerShell("rundll32.exe user32.dll,LockWorkStation", 5000);
    return { message: "Workstation locked." };
  }

  if (opts.action === "sleep") {
    await runPowerShell(
      "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)",
      5000
    );
    return { message: "Putting laptop to sleep." };
  }

  if (!opts.confirm) {
    return {
      requiresConfirmation: true,
      message: `Confirmation required to ${opts.action} the laptop. Use the Laptop HUD confirm action or confirm explicitly.`,
    };
  }

  if (opts.action === "shutdown") {
    await runPowerShell("shutdown /s /t 5", 5000);
    return { message: "Laptop will shut down in 5 seconds." };
  }

  await runPowerShell("shutdown /r /t 5", 5000);
  return { message: "Laptop will restart in 5 seconds." };
}

export function searchLocalFiles(query: string, folderKey?: string): FileMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const roots =
    folderKey && FOLDER_ALIASES[folderKey.toLowerCase()]
      ? [FOLDER_ALIASES[folderKey.toLowerCase()]]
      : [FOLDER_ALIASES.desktop, FOLDER_ALIASES.downloads, FOLDER_ALIASES.documents];

  const results: FileMatch[] = [];

  const walk = (dir: string, depth: number) => {
    if (depth > 3 || results.length >= 25 || !fs.existsSync(dir)) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (results.length >= 25) break;
      if (ent.name.startsWith(".") || ent.name === "node_modules") continue;
      const full = path.join(dir, ent.name);
      if (ent.name.toLowerCase().includes(q)) {
        try {
          const st = fs.statSync(full);
          results.push({
            name: ent.name,
            path: full,
            sizeKB: Math.round(st.size / 1024),
            modifiedAt: st.mtime.toISOString(),
          });
        } catch {
          // ignore
        }
      }
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      }
    }
  };

  for (const r of roots) walk(r, 0);
  return results;
}

export async function getClipboardText(): Promise<string> {
  return runPowerShell("Get-Clipboard -Raw", 4000);
}

export async function setClipboardText(text: string): Promise<void> {
  const escaped = text.replace(/'/g, "''");
  await runPowerShell(`Set-Clipboard -Value '${escaped}'`, 4000);
}

export async function runGuardedPowerShell(command: string): Promise<{
  allowed: boolean;
  output: string;
}> {
  const cfg = getConfig();
  if (!cfg.systemShellEnabled) {
    return {
      allowed: false,
      output:
        "Shell execution is currently locked (Safe Mode). Arm 'Shell Access' in the Laptop HUD to allow custom PowerShell commands.",
    };
  }
  const output = await runPowerShell(command, 15000);
  return { allowed: true, output: output || "(Command completed with no output)" };
}
