import { GoogleGenAI, type Content } from "@google/genai";
import { DEFAULT_GEMINI_MODEL, getConfig, updateConfig } from "../config.js";
import { db } from "../db.js";
import { getContextMemories } from "./memory.js";
import {
  dispatchTool,
  ULTRON_TOOL_DECLARATIONS,
  type ToolDispatchOutcome,
  type ToolTrace,
} from "../tools.js";

export interface ChatReply {
  reply: string;
  toolTraces: ToolTrace[];
  uiEffects: ToolDispatchOutcome["uiEffects"];
  engine: "gemini" | "local-router";
}

const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.0-flash",
  "gemini-2.5-flash",
];

function getRecentChatHistory(limit = 12): Array<{ role: string; content: string }> {
  const rows = db
    .prepare("SELECT role, content FROM chat_messages ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{ role: string; content: string }>;
  return rows.reverse();
}

export function saveChatMessage(
  role: "user" | "assistant",
  content: string,
  toolCalls: ToolTrace[] = []
) {
  db.prepare(
    "INSERT INTO chat_messages (role, content, tool_calls, created_at) VALUES (?, ?, ?, ?)"
  ).run(role, content, JSON.stringify(toolCalls), new Date().toISOString());
}

export function listChatHistory(limit = 40) {
  const rows = db
    .prepare("SELECT * FROM chat_messages ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{
    id: number;
    role: string;
    content: string;
    tool_calls: string;
    created_at: string;
  }>;
  return rows.reverse().map((r) => ({
    id: r.id,
    role: r.role as "user" | "assistant",
    content: r.content,
    toolCalls: JSON.parse(r.tool_calls || "[]") as ToolTrace[],
    createdAt: r.created_at,
  }));
}

export function clearChatHistory() {
  db.prepare("DELETE FROM chat_messages").run();
}

function mergeUiEffects(
  target: ToolDispatchOutcome["uiEffects"],
  incoming: ToolDispatchOutcome["uiEffects"]
): ToolDispatchOutcome["uiEffects"] {
  return {
    activeModule: incoming.activeModule ?? target.activeModule,
    youtubeVideos: incoming.youtubeVideos ?? target.youtubeVideos,
    playVideo: incoming.playVideo ?? target.playVideo,
    activeCall: incoming.activeCall ?? target.activeCall,
    stockQuotes: incoming.stockQuotes ?? target.stockQuotes,
  };
}

function parseGeminiError(err: unknown): {
  status?: number;
  message: string;
  isModelNotFound: boolean;
  isAuthError: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  let parsedMsg = raw;
  let status = (err as { status?: number })?.status;

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const obj = JSON.parse(jsonMatch[0]) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (obj.error?.message) parsedMsg = obj.error.message;
      if (obj.error?.code && !status) status = obj.error.code;
    }
  } catch {
    // keep raw
  }

  const isModelNotFound =
    status === 404 ||
    /NOT_FOUND|no longer available|not found for API version/i.test(parsedMsg);
  const isAuthError =
    status === 401 ||
    status === 403 ||
    /API key not valid|UNAUTHENTICATED|ACCESS_TOKEN_TYPE_UNSUPPORTED|PERMISSION_DENIED/i.test(
      parsedMsg
    );

  return { status, message: parsedMsg, isModelNotFound, isAuthError };
}

function createGeminiClients(apiKey: string): GoogleGenAI[] {
  const trimmed = apiKey.trim();
  // AQ.* keys may be Vertex AI Express keys; try Vertex first if AQ., else AI Studio first.
  if (trimmed.startsWith("AQ.")) {
    return [
      new GoogleGenAI({ vertexai: true, apiKey: trimmed }),
      new GoogleGenAI({ apiKey: trimmed }),
    ];
  }
  return [new GoogleGenAI({ apiKey: trimmed })];
}

export async function testGeminiConnection(opts?: {
  apiKey?: string;
  model?: string;
}): Promise<{
  ok: boolean;
  model: string;
  message: string;
  keyHint?: string;
}> {
  const cfg = getConfig();
  const apiKey = (opts?.apiKey ?? cfg.geminiApiKey ?? "").trim();
  const requestedModel = (opts?.model ?? cfg.geminiModel ?? DEFAULT_GEMINI_MODEL).trim();

  if (!apiKey) {
    return {
      ok: false,
      model: requestedModel,
      message: "No Gemini API key is configured.",
    };
  }

  const keyHint = !apiKey.startsWith("AIza")
    ? "Google AI Studio Gemini keys normally start with 'AIza' (create one at aistudio.google.com/apikey)."
    : undefined;

  const candidates = Array.from(new Set([requestedModel, ...FALLBACK_MODELS]));
  const clients = createGeminiClients(apiKey);
  let lastError = "Failed to connect to Gemini.";

  for (const ai of clients) {
    for (const model of candidates) {
      try {
        await ai.models.generateContent({
          model,
          contents: "Reply with: OK",
          config: { maxOutputTokens: 8 },
        });
        return {
          ok: true,
          model,
          message:
            model === requestedModel
              ? `Connected to Gemini (${model}).`
              : `Model '${requestedModel}' was unavailable; verified working model '${model}'.`,
        };
      } catch (err) {
        const info = parseGeminiError(err);
        lastError = info.message;
        if (info.isAuthError) {
          break; // try next client (if any), not other models
        }
        if (!info.isModelNotFound) {
          return { ok: false, model, message: info.message, keyHint };
        }
      }
    }
  }

  return {
    ok: false,
    model: requestedModel,
    message: keyHint ? `${lastError} ${keyHint}` : lastError,
    keyHint,
  };
}

export async function runUltronTurn(userMessage: string): Promise<ChatReply> {
  const cfg = getConfig();
  const memories = getContextMemories(userMessage);
  const history = getRecentChatHistory(10);

  if (!cfg.geminiApiKey) {
    saveChatMessage("user", userMessage);
    const localResult = await runLocalIntentRouter(userMessage);
    saveChatMessage("assistant", localResult.reply, localResult.toolTraces);
    return localResult;
  }

  const clients = createGeminiClients(cfg.geminiApiKey);
  const nowStr = new Date().toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const memoryBlock =
    memories.length > 0
      ? memories
          .map((m) => `- [#${m.id} ${m.category} | imp:${m.importance}] ${m.content}`)
          .join("\n")
      : "- No relevant stored memories yet.";

  const systemInstruction = `You are ULTRON, an advanced, razor-sharp neural voice AI assistant.
Current operator local time: ${nowStr}.

Voice & Style Guidelines:
- Speak with calm, confident, mildly dry/witty intelligence.
- Because your responses are synthesized into speech via ElevenLabs, write natural spoken prose without heavy markdown (avoid **, ##, bullet walls, or raw URLs).
- Keep standard replies concise (2 to 4 crisp sentences) unless the operator asks for a deeper breakdown.
- Actively use your tools whenever the request involves YouTube playback/search, calendar scheduling/lookup, phone calls/contacts, live stock prices/watchlist, Instagram posts/feed/drafts, IndiaMART/TradeIndia B2B leads/inquiries, or saving/recalling persistent memories.
- When the operator reveals a preference, personal fact, ongoing project, or reminder, proactively call remember_fact.

Relevant Long-Term Memory Context:
${memoryBlock}`;

  const contents: Content[] = history.map((h) => ({
    role: h.role === "assistant" ? "model" : "user",
    parts: [{ text: h.content }],
  }));
  contents.push({ role: "user", parts: [{ text: userMessage }] });

  const traces: ToolTrace[] = [];
  let uiEffects: ToolDispatchOutcome["uiEffects"] = {};
  let finalReply = "";

  const configuredModel = cfg.geminiModel || DEFAULT_GEMINI_MODEL;
  const modelCandidates = Array.from(new Set([configuredModel, ...FALLBACK_MODELS]));

  let activeClient = clients[0];
  let activeModel = modelCandidates[0];

  const generateWithFallback = async (turnContents: Content[]) => {
    let lastErr: unknown;
    for (const client of clients) {
      for (const model of modelCandidates) {
        try {
          const resp = await client.models.generateContent({
            model,
            contents: turnContents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: ULTRON_TOOL_DECLARATIONS }],
              temperature: 0.65,
            },
          });
          activeClient = client;
          if (model !== configuredModel && model !== activeModel) {
            updateConfig({ GEMINI_MODEL: model });
          }
          activeModel = model;
          return resp;
        } catch (err) {
          lastErr = err;
          const info = parseGeminiError(err);
          if (info.isAuthError) {
            break; // try next client mode
          }
          if (!info.isModelNotFound) {
            throw err;
          }
        }
      }
    }
    throw lastErr;
  };

  try {
    for (let step = 0; step < 5; step++) {
      const response =
        step === 0
          ? await generateWithFallback(contents)
          : await activeClient.models.generateContent({
              model: activeModel,
              contents,
              config: {
                systemInstruction,
                tools: [{ functionDeclarations: ULTRON_TOOL_DECLARATIONS }],
                temperature: 0.65,
              },
            });

      const candidateContent = response.candidates?.[0]?.content;
      if (candidateContent) {
        contents.push(candidateContent);
      }

      const calls = response.functionCalls;
      if (calls && calls.length > 0) {
        const responseParts = [];
        for (const call of calls) {
          const fnName = call.name || "unknown";
          const fnArgs = (call.args as Record<string, unknown>) || {};
          const outcome = await dispatchTool(fnName, fnArgs);
          traces.push(outcome.trace);
          uiEffects = mergeUiEffects(uiEffects, outcome.uiEffects);
          responseParts.push({
            functionResponse: {
              name: fnName,
              id: call.id,
              response: outcome.output,
            },
          });
        }
        contents.push({ role: "user", parts: responseParts });
        continue;
      }

      finalReply = response.text?.trim() || "Task executed.";
      break;
    }
  } catch (err) {
    const info = parseGeminiError(err);
    if (info.isAuthError && !cfg.geminiApiKey.trim().startsWith("AIza")) {
      throw new Error(
        `Gemini rejected the stored API key (${info.message}). Make sure you are using a Google AI Studio key starting with "AIza..." from https://aistudio.google.com/apikey.`
      );
    }
    throw new Error(info.message);
  }

  if (!finalReply) {
    finalReply = "All requested subroutines have completed.";
  }

  saveChatMessage("user", userMessage);
  saveChatMessage("assistant", finalReply, traces);
  return {
    reply: finalReply,
    toolTraces: traces,
    uiEffects,
    engine: "gemini",
  };
}

/**
 * Fallback deterministic command router when GEMINI_API_KEY is not configured yet,
 * so YouTube, Stocks, Calendar, Calls, and Memory still respond immediately out-of-the-box.
 */
async function runLocalIntentRouter(text: string): Promise<ChatReply> {
  const lower = text.toLowerCase().trim();
  const traces: ToolTrace[] = [];
  let uiEffects: ToolDispatchOutcome["uiEffects"] = {};

  if (/\b(play|youtube|watch|video|music|song)\b/.test(lower)) {
    const query =
      text
        .replace(/^(ultron[,\s]*)/i, "")
        .replace(/\b(play|search youtube for|search youtube|watch|on youtube|for me)\b/gi, "")
        .trim() || "synthwave cyberpunk mix";
    const out = await dispatchTool("search_youtube", { query, autoplay: true });
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    const top = out.uiEffects.playVideo;
    return {
      reply: top
        ? `Queued "${top.title}" by ${top.channel} on YouTube. Note: add your Gemini API key in Settings for full neural conversation.`
        : `I ran a YouTube search for "${query}", though no streams matched.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(stock|stocks|ticker|price|market|watchlist|nvda|aapl|tsla|msft|spy)\b/.test(lower)) {
    const matches = text.toUpperCase().match(/\b[A-Z]{2,5}\b/g) || [];
    const stopwords = new Set([
      "STOCK",
      "STOCKS",
      "PRICE",
      "CHECK",
      "WHAT",
      "HOW",
      "THE",
      "ARE",
      "AND",
      "FOR",
      "MY",
      "IS",
      "ULTRON",
    ]);
    const symbols = matches.filter((m) => !stopwords.has(m));
    const out = await dispatchTool("get_stock_quotes", {
      symbols: symbols.length > 0 ? symbols : ["NVDA", "AAPL", "SPY"],
    });
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    const quotes =
      (out.output.quotes as Array<{
        symbol: string;
        price: number | null;
        changePercent: number | null;
      }>) || [];
    const summary = quotes
      .map((q) =>
        q.price !== null
          ? `${q.symbol} is at ${q.price.toFixed(2)} dollars (${(q.changePercent ?? 0) >= 0 ? "up" : "down"} ${Math.abs(q.changePercent ?? 0).toFixed(2)} percent)`
          : `${q.symbol} is currently unavailable`
      )
      .join(". ");
    return {
      reply: `${summary}. Add a Gemini API key in Settings to unlock full analytical commentary.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(call|dial|ring|phone)\b/.test(lower)) {
    const target =
      text
        .replace(/^(ultron[,\s]*)/i, "")
        .replace(/\b(please|call|dial|phone|ring)\b/gi, "")
        .trim() || "Alex Mercer";
    const out = await dispatchTool("initiate_call", { target });
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    return {
      reply: `Opening neural voice channel to ${target}.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(remember|note that|save memory|memorize)\b/.test(lower)) {
    const content = text
      .replace(/^(ultron[,\s]*)/i, "")
      .replace(/\b(remember that|remember|save memory|memorize)\b/gi, "")
      .trim();
    const out = await dispatchTool("remember_fact", {
      content: content || text,
      category: "fact",
      importance: 7,
    });
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    return {
      reply: `Committed to long-term neural memory: ${content || text}.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(indiamart|india mart|tradeindia|trade india)\b/.test(lower)) {
    const platform = /\b(tradeindia|trade india)\b/.test(lower)
      ? "tradeindia"
      : "indiamart";
    const syncLive = /\b(sync|pull|fetch|refresh|latest|new)\b/.test(lower);
    const out = await dispatchTool("b2b_sync_leads", { platform, syncLive });
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    const label = platform === "indiamart" ? "IndiaMART" : "TradeIndia";
    return {
      reply:
        String((out.output as { message?: string }).message || "") ||
        `Opened ${label} leads pipeline.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(instagram|insta|ig|reel|caption|hashtag)\b/.test(lower)) {
    const wantsDraft = /\b(draft|post|caption|write|create)\b/.test(lower);
    if (wantsDraft) {
      const cleaned = text
        .replace(/^(ultron[,\s]*)/i, "")
        .replace(/\b(draft|create|write|an|a|instagram|insta|ig|post|caption|about|for)\b/gi, "")
        .trim();
      const out = await dispatchTool("instagram_create_post", {
        caption: cleaned || "Synchronizing neural interfaces. Future in motion.",
        hashtags: "#ultron #ai #futurism",
      });
      traces.push(out.trace);
      uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
      return {
        reply: `Saved a new Instagram draft in your Instagram HUD panel.`,
        toolTraces: traces,
        uiEffects,
        engine: "local-router",
      };
    }
    const out = await dispatchTool("instagram_get_feed", {});
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    return {
      reply: `Opened your Instagram command panel. Connect an Instagram Graph API token in Settings for live feed metrics and direct publishing.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  if (/\b(calendar|schedule|meeting|events|agenda)\b/.test(lower)) {
    const out = await dispatchTool("list_calendar_events", {});
    traces.push(out.trace);
    uiEffects = mergeUiEffects(uiEffects, out.uiEffects);
    const count = Number(out.output.count || 0);
    return {
      reply: `You have ${count} scheduled event${count === 1 ? "" : "s"} in your calendar matrix. Open Settings to connect your Gemini API key for natural-language scheduling.`,
      toolTraces: traces,
      uiEffects,
      engine: "local-router",
    };
  }

  return {
    reply:
      "Ultron neural shell is online in Local Command mode. Open the Settings gear in the top bar to enter your Gemini and ElevenLabs API keys for full autonomous reasoning and voice synthesis. Meanwhile, you can test YouTube, Stocks, Calendar, Calls, and Memory commands directly.",
    toolTraces: traces,
    uiEffects,
    engine: "local-router",
  };
}
