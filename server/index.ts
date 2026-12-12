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
} from "./services/gemini.js";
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

const app = express();
app.use(cors());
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
    console.error("Chat error:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to process turn",
    });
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

// Production static serving if dist/ exists
const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const cfg = getConfig();
app.listen(cfg.port, () => {
  console.log(`ULTRON Neural Core online at http://localhost:${cfg.port}`);
});
