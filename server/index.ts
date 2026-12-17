import express from "express";
import cors from "cors";
import path from "node:path";
import fs from "node:fs";
import { getConfig, getPublicConfig, updateConfig } from "./config.js";
import {
  clearChatHistory,
  listChatHistory,
  runUltronTurn,
  testGeminiConnection,
  testProviderConnection,
} from "./services/gemini.js";
import type { BrainProvider } from "./config.js";
import { listElevenLabsVoices, synthesizeElevenLabs } from "./services/elevenlabs.js";
import { searchYouTube } from "./services/youtube.js";
import {
  createEvent,
  deleteEvent,
  exportEventsIcs,
  listEvents,
} from "./services/calendar.js";
import {
  addContact,
  deleteContact,
  initiateCall,
  listCallLogs,
  listContacts,
  updateCallDuration,
} from "./services/calls.js";
import {
  addToWatchlist,
  getStockQuote,
  getWatchlistQuotes,
  removeFromWatchlist,
} from "./services/stocks.js";
import {
  addMemory,
  deleteMemory,
  listMemories,
  searchMemories,
} from "./services/memory.js";
import {
  createDraft,
  deleteDraft,
  getInstagramOverview,
  listMediaComments,
  publishInstagramPost,
  replyToMediaComment,
} from "./services/instagram.js";
import {
  addLead,
  deleteLead,
  listLeads,
  syncPlatformLeads,
  updateLeadStatus,
  type B2BPlatform,
} from "./services/b2b.js";
import {
  deleteEmail,
  listEmails,
  markEmailRead,
  saveDraftEmail,
  sendEmail,
  syncEmailInbox,
  type EmailFolder,
} from "./services/email.js";
import {
  controlMediaAndVolume,
  getClipboardText,
  getSystemTelemetry,
  launchTarget,
  manageWindow,
  powerAction,
  runGuardedPowerShell,
  searchLocalFiles,
  setClipboardText,
  setScreenBrightness,
  takeScreenshot,
} from "./services/system.js";

const cfg = getConfig();
const ALLOWED_ORIGINS = new Set([
  `http://localhost:${cfg.port}`,
  `http://127.0.0.1:${cfg.port}`,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function isLocalOrigin(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return ALLOWED_ORIGINS.has(u.origin);
  } catch {
    return false;
  }
}

export function redactSecrets(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_KEY]")
    .replace(/sk_[0-9A-Za-z]{20,}/g, "[REDACTED_KEY]")
    .replace(/((?:access_token|glusr_crm_key|key|token|password|auth)=)[^&\s"']+/gi, "$1[REDACTED]");
}

const app = express();
app.disable("x-powered-by");

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        cb(null, true);
      } else {
        cb(new Error("Blocked by CORS policy"));
      }
    },
  })
);

// Block cross-site mutating requests (CSRF / drive-by browser calls from external websites)
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.headers.origin;
    const referer = req.headers.referer;
    if ((origin && !isLocalOrigin(origin)) || (!origin && referer && !isLocalOrigin(referer))) {
      res.status(403).json({ error: "Forbidden: cross-origin API mutation blocked" });
      return;
    }
  }
  next();
});

app.use(express.json({ limit: "2mb" }));

// Health & Config
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString(), config: getPublicConfig() });
});

app.get("/api/config", (_req, res) => {
  res.json(getPublicConfig());
});

app.post("/api/config", (req, res) => {
  const updated = updateConfig(req.body || {});
  res.json(updated);
});

app.post("/api/config/test-gemini", async (req, res) => {
  const result = await testGeminiConnection({
    apiKey: req.body?.apiKey ? String(req.body.apiKey) : undefined,
    model: req.body?.model ? String(req.body.model) : undefined,
  });
  res.json(result);
});

app.post("/api/config/test-provider", async (req, res) => {
  const raw = String(req.body?.provider || "gemini").toLowerCase();
  const provider = (
    ["gemini", "omniroute", "freellmapi", "ollama"].includes(raw) ? raw : "gemini"
  ) as Exclude<BrainProvider, "auto">;
  const result = await testProviderConnection({
    provider,
    baseUrl: req.body?.baseUrl ? String(req.body.baseUrl) : undefined,
    apiKey: req.body?.apiKey !== undefined ? String(req.body.apiKey) : undefined,
    model: req.body?.model ? String(req.body.model) : undefined,
  });
  res.json(result);
});

// Chat / Gemini Brain
app.get("/api/chat/history", (_req, res) => {
  res.json({ messages: listChatHistory() });
});

app.delete("/api/chat/history", (_req, res) => {
  clearChatHistory();
  res.json({ ok: true });
});

app.post("/api/chat", async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      res.status(400).json({ error: "Message is required" });
      return;
    }
    const result = await runUltronTurn(message);
    res.json(result);
  } catch (err) {
    const safeMsg = redactSecrets(err instanceof Error ? err.message : "Failed to process turn");
    console.error("Chat error:", safeMsg);
    res.status(500).json({ error: safeMsg });
  }
});

// ElevenLabs Voice Synthesis
app.get("/api/tts/voices", async (_req, res) => {
  const data = await listElevenLabsVoices();
  res.json(data);
});

app.post("/api/tts", async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) {
      res.status(400).json({ error: "Text is required" });
      return;
    }
    const upstream = await synthesizeElevenLabs({
      text,
      voiceId: req.body?.voiceId,
      modelId: req.body?.modelId,
    });
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.send(buffer);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : "TTS failed",
    });
  }
});

// YouTube
app.get("/api/youtube/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) {
      res.status(400).json({ error: "Query parameter q is required" });
      return;
    }
    const result = await searchYouTube(q, 8);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "YouTube search failed",
    });
  }
});

// Calendar
app.get("/api/calendar/events", (req, res) => {
  const events = listEvents({
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined,
  });
  res.json({ events });
});

app.post("/api/calendar/events", (req, res) => {
  try {
    const ev = createEvent(req.body);
    res.json({ event: ev });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Invalid event data",
    });
  }
});

app.delete("/api/calendar/events/:id", (req, res) => {
  const deleted = deleteEvent(Number(req.params.id));
  res.json({ deleted });
});

app.get("/api/calendar/export.ics", (_req, res) => {
  const ics = exportEventsIcs();
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="ultron-calendar.ics"');
  res.send(ics);
});

// Calls & Contacts
app.get("/api/calls", (_req, res) => {
  res.json({ contacts: listContacts(), logs: listCallLogs() });
});

app.post("/api/calls/contacts", (req, res) => {
  const { name, phone, role, notes } = req.body || {};
  if (!name || !phone) {
    res.status(400).json({ error: "Name and phone are required" });
    return;
  }
  const contact = addContact({ name, phone, role, notes });
  res.json({ contact });
});

app.delete("/api/calls/contacts/:id", (req, res) => {
  res.json({ deleted: deleteContact(Number(req.params.id)) });
});

app.post("/api/calls/dial", async (req, res) => {
  try {
    const target = String(req.body?.target || "").trim();
    if (!target) {
      res.status(400).json({ error: "Target is required" });
      return;
    }
    const result = await initiateCall({ target, message: req.body?.message });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Call initiation failed",
    });
  }
});

app.post("/api/calls/:id/end", (req, res) => {
  updateCallDuration(
    Number(req.params.id),
    Number(req.body?.durationSec || 0),
    "completed"
  );
  res.json({ ok: true });
});

// Stocks
app.get("/api/stocks/watchlist", async (_req, res) => {
  const quotes = await getWatchlistQuotes();
  res.json({ quotes });
});

app.get("/api/stocks/quote", async (req, res) => {
  const symbol = String(req.query.symbol || "").trim();
  if (!symbol) {
    res.status(400).json({ error: "symbol is required" });
    return;
  }
  const quote = await getStockQuote(symbol);
  res.json({ quote });
});

app.post("/api/stocks/watchlist", async (req, res) => {
  const symbol = String(req.body?.symbol || "").trim();
  if (!symbol) {
    res.status(400).json({ error: "symbol is required" });
    return;
  }
  const quote = await addToWatchlist(symbol);
  res.json({ quote });
});

app.delete("/api/stocks/watchlist/:symbol", (req, res) => {
  res.json({ deleted: removeFromWatchlist(req.params.symbol) });
});

// Memory
app.get("/api/memories", (req, res) => {
  const q = req.query.q ? String(req.query.q) : "";
  const category = req.query.category ? String(req.query.category) : undefined;
  const memories = q ? searchMemories(q, 50) : listMemories(category, 100);
  res.json({ memories });
});

app.post("/api/memories", (req, res) => {
  const content = String(req.body?.content || "").trim();
  if (!content) {
    res.status(400).json({ error: "Memory content is required" });
    return;
  }
  const memory = addMemory({
    content,
    category: req.body?.category,
    importance: req.body?.importance,
    tags: req.body?.tags,
  });
  res.json({ memory });
});

app.delete("/api/memories/:id", (req, res) => {
  res.json({ deleted: deleteMemory(Number(req.params.id)) });
});

// Instagram
app.get("/api/instagram", async (_req, res) => {
  const overview = await getInstagramOverview();
  res.json(overview);
});

app.post("/api/instagram/drafts", (req, res) => {
  const caption = String(req.body?.caption || "").trim();
  if (!caption) {
    res.status(400).json({ error: "Caption is required" });
    return;
  }
  const draft = createDraft({
    caption,
    hashtags: req.body?.hashtags,
    imageUrl: req.body?.imageUrl,
  });
  res.json({ draft });
});

app.delete("/api/instagram/drafts/:id", (req, res) => {
  res.json({ deleted: deleteDraft(Number(req.params.id)) });
});

app.post("/api/instagram/publish", async (req, res) => {
  try {
    const result = await publishInstagramPost({
      caption: String(req.body?.caption || ""),
      hashtags: req.body?.hashtags,
      imageUrl: String(req.body?.imageUrl || ""),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to publish Instagram post",
    });
  }
});

app.get("/api/instagram/media/:mediaId/comments", async (req, res) => {
  try {
    const comments = await listMediaComments(req.params.mediaId);
    res.json({ comments });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to load comments",
    });
  }
});

app.post("/api/instagram/media/:mediaId/comments", async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      res.status(400).json({ error: "Reply message is required" });
      return;
    }
    const result = await replyToMediaComment(req.params.mediaId, message);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to post reply",
    });
  }
});

// B2B Marketplaces: IndiaMART & TradeIndia
app.get("/api/b2b/:platform/leads", (req, res) => {
  const platform = (
    req.params.platform === "tradeindia" ? "tradeindia" : "indiamart"
  ) as B2BPlatform;
  const status = req.query.status ? String(req.query.status) : undefined;
  res.json({ leads: listLeads(platform, status) });
});

app.post("/api/b2b/:platform/sync", async (req, res) => {
  try {
    const platform = (
      req.params.platform === "tradeindia" ? "tradeindia" : "indiamart"
    ) as B2BPlatform;
    const result = await syncPlatformLeads(platform);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "B2B sync failed",
    });
  }
});

app.post("/api/b2b/:platform/leads", (req, res) => {
  const platform = (
    req.params.platform === "tradeindia" ? "tradeindia" : "indiamart"
  ) as B2BPlatform;
  const buyerName = String(req.body?.buyerName || "").trim();
  const product = String(req.body?.product || "").trim();
  if (!buyerName || !product) {
    res.status(400).json({ error: "buyerName and product are required" });
    return;
  }
  const lead = addLead({
    platform,
    buyerName,
    company: req.body?.company,
    phone: req.body?.phone,
    email: req.body?.email,
    city: req.body?.city,
    product,
    message: req.body?.message,
  });
  res.json({ lead });
});

app.patch("/api/b2b/leads/:id", (req, res) => {
  const status = String(req.body?.status || "").trim();
  if (!status) {
    res.status(400).json({ error: "status is required" });
    return;
  }
  const lead = updateLeadStatus(Number(req.params.id), status);
  res.json({ lead });
});

app.delete("/api/b2b/leads/:id", (req, res) => {
  res.json({ deleted: deleteLead(Number(req.params.id)) });
});

// Email
app.get("/api/email", (req, res) => {
  const folder = req.query.folder ? (String(req.query.folder) as EmailFolder) : undefined;
  const q = req.query.q ? String(req.query.q) : undefined;
  res.json({ emails: listEmails(folder, q) });
});

app.post("/api/email/sync", async (_req, res) => {
  try {
    const result = await syncEmailInbox(15);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Inbox sync failed",
    });
  }
});

app.post("/api/email/draft", (req, res) => {
  const to = String(req.body?.to || "").trim();
  const subject = String(req.body?.subject || "").trim();
  const body = String(req.body?.body || "").trim();
  if (!subject && !body) {
    res.status(400).json({ error: "Subject or body is required" });
    return;
  }
  const email = saveDraftEmail({ to, subject, body });
  res.json({ email });
});

app.post("/api/email/send", async (req, res) => {
  try {
    const to = String(req.body?.to || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const body = String(req.body?.body || "").trim();
    if (!to || (!subject && !body)) {
      res.status(400).json({ error: "Recipient and message are required" });
      return;
    }
    const result = await sendEmail({ to, subject, body });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to send email",
    });
  }
});

app.post("/api/email/:id/read", (req, res) => {
  res.json({ updated: markEmailRead(Number(req.params.id)) });
});

app.delete("/api/email/:id", (req, res) => {
  res.json({ deleted: deleteEmail(Number(req.params.id)) });
});

// Laptop / System Control
app.get("/api/system/telemetry", async (_req, res) => {
  try {
    const telemetry = await getSystemTelemetry();
    res.json({ telemetry });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to read telemetry",
    });
  }
});

app.post("/api/system/launch", async (req, res) => {
  try {
    const target = String(req.body?.target || "").trim();
    const result = await launchTarget(target);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Launch failed",
    });
  }
});

app.post("/api/system/media", async (req, res) => {
  try {
    const action = String(req.body?.action || "mute");
    const value = typeof req.body?.value === "number" ? req.body.value : undefined;
    const result =
      action === "brightness"
        ? await setScreenBrightness(value ?? 70)
        : await controlMediaAndVolume({
            action: action as
              | "mute"
              | "volume_up"
              | "volume_down"
              | "set_volume"
              | "play_pause"
              | "next_track"
              | "prev_track",
            value,
          });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Media action failed",
    });
  }
});

app.post("/api/system/window", async (req, res) => {
  try {
    const action = req.body?.action === "close" ? "close" : "focus";
    const processName = String(req.body?.processName || "");
    const result = await manageWindow({ action, processName });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Window action failed",
    });
  }
});

app.post("/api/system/power", async (req, res) => {
  try {
    const action = String(req.body?.action || "lock");
    if (action === "screenshot") {
      const shot = await takeScreenshot();
      res.json({ message: `Screenshot saved to ${shot.path}`, ...shot });
      return;
    }
    const result = await powerAction({
      action: action as "lock" | "sleep" | "shutdown" | "restart",
      confirm: Boolean(req.body?.confirm),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Power action failed",
    });
  }
});

app.get("/api/system/files", (req, res) => {
  const q = String(req.query.q || "");
  const folder = req.query.folder ? String(req.query.folder) : undefined;
  res.json({ files: searchLocalFiles(q, folder) });
});

app.get("/api/system/clipboard", async (_req, res) => {
  try {
    const text = await getClipboardText();
    res.json({ text });
  } catch {
    res.json({ text: "" });
  }
});

app.post("/api/system/clipboard", async (req, res) => {
  try {
    await setClipboardText(String(req.body?.text || ""));
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Clipboard write failed",
    });
  }
});

app.post("/api/system/shell", async (req, res) => {
  try {
    const command = String(req.body?.command || "").trim();
    if (!command) {
      res.status(400).json({ error: "command is required" });
      return;
    }
    const result = await runGuardedPowerShell(command);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "PowerShell execution failed",
    });
  }
});

// Production static serving if dist/ exists
const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err?.message === "Blocked by CORS policy") {
      res.status(403).json({ error: "Forbidden: origin not allowed" });
      return;
    }
    next(err);
  }
);

app.listen(cfg.port, "127.0.0.1", () => {
  console.log(`ULTRON Neural Core online at http://127.0.0.1:${cfg.port}`);
});
