import {
  dispatchTool,
  toOpenAITools,
  type ToolDispatchOutcome,
  type ToolTrace,
} from "../tools.js";

export type OpenAICompatProvider = "omniroute" | "freellmapi" | "ollama";

interface OpenAIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
  model?: string;
  error?: { message?: string; code?: string | number };
}

export function normalizeOpenAIBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

function buildHeaders(apiKey?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  return headers;
}

export async function discoverOpenAICompatModels(opts: {
  baseUrl: string;
  apiKey?: string;
  timeoutMs?: number;
}): Promise<string[]> {
  const base = normalizeOpenAIBaseUrl(opts.baseUrl);
  if (!base) return [];

  try {
    const resp = await fetch(`${base}/models`, {
      headers: buildHeaders(opts.apiKey),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 4000),
    });
    if (resp.ok) {
      const json = (await resp.json()) as {
        data?: Array<{ id?: string; name?: string }>;
        models?: Array<{ id?: string; name?: string }>;
      };
      const items = json.data || json.models || [];
      const ids = items
        .map((m) => m.id || m.name || "")
        .filter(Boolean);
      if (ids.length > 0) return ids;
    }
  } catch {
    // try Ollama native /api/tags fallback below
  }

  // Ollama native tags fallback if /v1/models didn't return anything
  const root = base.replace(/\/v1$/, "");
  try {
    const resp = await fetch(`${root}/api/tags`, {
      signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
    });
    if (resp.ok) {
      const json = (await resp.json()) as {
        models?: Array<{ name?: string; model?: string }>;
      };
      return (json.models || [])
        .map((m) => m.name || m.model || "")
        .filter(Boolean);
    }
  } catch {
    // offline
  }
  return [];
}

export async function testOpenAICompatConnection(opts: {
  provider: OpenAICompatProvider;
  baseUrl: string;
  apiKey?: string;
  model?: string;
}): Promise<{
  ok: boolean;
  model: string;
  models: string[];
  message: string;
}> {
  const base = normalizeOpenAIBaseUrl(opts.baseUrl);
  if (!base) {
    return { ok: false, model: "", models: [], message: "Base URL is required." };
  }

  const discovered = await discoverOpenAICompatModels({
    baseUrl: base,
    apiKey: opts.apiKey,
    timeoutMs: 4500,
  });

  const targetModel =
    (opts.model || "").trim() ||
    discovered[0] ||
    (opts.provider === "ollama" ? "llama3.2" : "auto");

  try {
    const resp = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: buildHeaders(opts.apiKey),
      body: JSON.stringify({
        model: targetModel,
        messages: [{ role: "user", content: "Reply with: OK" }],
        max_tokens: 12,
        temperature: 0,
      }),
      signal: AbortSignal.timeout(12000),
    });

    const data = (await resp.json()) as ChatCompletionResponse;
    if (!resp.ok || data.error) {
      const errMsg = data.error?.message || `HTTP ${resp.status}`;
      return {
        ok: false,
        model: targetModel,
        models: discovered,
        message: `${opts.provider} error: ${errMsg}`,
      };
    }

    const usedModel = data.model || targetModel;
    return {
      ok: true,
      model: usedModel,
      models: discovered,
      message: `Connected to ${opts.provider} (${usedModel})${
        discovered.length > 0 ? ` • ${discovered.length} model(s) discovered` : ""
      }.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    return {
      ok: false,
      model: targetModel,
      models: discovered,
      message: `Could not reach ${opts.provider} at ${base} (${msg}).`,
    };
  }
}

export async function runOpenAICompatTurn(opts: {
  provider: OpenAICompatProvider;
  baseUrl: string;
  apiKey?: string;
  model: string;
  systemInstruction: string;
  history: Array<{ role: string; content: string }>;
  userMessage: string;
  mergeUiEffects: (
    target: ToolDispatchOutcome["uiEffects"],
    incoming: ToolDispatchOutcome["uiEffects"]
  ) => ToolDispatchOutcome["uiEffects"];
  timeoutMs?: number;
}): Promise<{
  reply: string;
  toolTraces: ToolTrace[];
  uiEffects: ToolDispatchOutcome["uiEffects"];
  modelUsed: string;
}> {
  const base = normalizeOpenAIBaseUrl(opts.baseUrl);
  if (!base) {
    throw new Error(`${opts.provider} base URL is not configured`);
  }

  const messages: OpenAIMessage[] = [
    { role: "system", content: opts.systemInstruction },
    ...opts.history.map((h) => ({
      role: (h.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
      content: h.content,
    })),
    { role: "user", content: opts.userMessage },
  ];

  const tools = toOpenAITools();
  const traces: ToolTrace[] = [];
  let uiEffects: ToolDispatchOutcome["uiEffects"] = {};
  let finalReply = "";
  let modelUsed = opts.model || "auto";
  let useTools = true;

  for (let step = 0; step < 5; step++) {
    const bodyPayload: Record<string, unknown> = {
      model: modelUsed,
      messages,
      temperature: 0.65,
    };
    if (useTools) {
      bodyPayload.tools = tools;
      bodyPayload.tool_choice = "auto";
    }

    const resp = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: buildHeaders(opts.apiKey),
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 45000),
    });

    const data = (await resp.json().catch(() => ({}))) as ChatCompletionResponse;

    if (!resp.ok || data.error) {
      const errMsg = data.error?.message || `HTTP ${resp.status}`;
      // Some small local Ollama models don't support tool calling; retry cleanly without tools.
      if (useTools && /tool|function/i.test(errMsg) && (resp.status === 400 || resp.status === 422)) {
        useTools = false;
        step -= 1;
        continue;
      }
      throw new Error(`${opts.provider}: ${errMsg}`);
    }

    if (data.model) modelUsed = data.model;
    const msg = data.choices?.[0]?.message;
    if (!msg) {
      throw new Error(`${opts.provider} returned an empty response`);
    }

    const toolCalls = msg.tool_calls;
    if (toolCalls && toolCalls.length > 0) {
      messages.push({
        role: "assistant",
        content: msg.content ?? null,
        tool_calls: toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.function?.name || "unknown",
            arguments: tc.function?.arguments || "{}",
          },
        })),
      });

      for (const tc of toolCalls) {
        const fnName = tc.function?.name || "unknown";
        let fnArgs: Record<string, unknown> = {};
        try {
          fnArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          fnArgs = {};
        }
        const outcome = await dispatchTool(fnName, fnArgs);
        traces.push(outcome.trace);
        uiEffects = opts.mergeUiEffects(uiEffects, outcome.uiEffects);
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          name: fnName,
          content: JSON.stringify(outcome.output),
        });
      }
      continue;
    }

    finalReply = (msg.content || "").trim() || "Task executed.";
    break;
  }

  return {
    reply: finalReply || "All requested subroutines have completed.",
    toolTraces: traces,
    uiEffects,
    modelUsed,
  };
}
