import "server-only";
import { aiConfig } from "@/lib/config";
import { logError } from "@/lib/security/redact";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function completeJson(messages: ChatMessage[]): Promise<string | null> {
  const config = aiConfig();
  if (!config.apiKey) return null;
  if (config.provider === "gemini" && !config.baseUrl.includes("/openai") && !config.baseUrl.endsWith("/v1")) {
    return geminiComplete(messages, config);
  }
  return openAiCompatibleComplete(messages, config);
}

async function geminiComplete(messages: ChatMessage[], config: ReturnType<typeof aiConfig>): Promise<string | null> {
  const model = config.model || "gemini-2.5-flash";
  const base = (config.baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
  const system = messages.find((message) => message.role === "system")?.content;
  const contents = messages.filter((message) => message.role !== "system").map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const body = {
    contents,
    systemInstruction: system ? { parts: [{ text: system }] } : undefined,
    generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
  };
  const first = await postJson(`${base}/models/${model}:generateContent`, body, { "x-goog-api-key": config.apiKey });
  if (first.ok) return geminiText(first.json);
  const retry = await postJson(`${base}/models/${model}:generateContent`, {
    ...body,
    generationConfig: { temperature: 0.1 },
  }, { "x-goog-api-key": config.apiKey });
  if (!retry.ok) {
    logError("Gemini request failed", new Error(`HTTP ${retry.status}`));
    return null;
  }
  return geminiText(retry.json);
}

function geminiText(payload: unknown): string | null {
  const candidate = (payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0];
  return candidate?.content?.parts?.map((part) => part.text ?? "").join("") || null;
}

async function openAiCompatibleComplete(messages: ChatMessage[], config: ReturnType<typeof aiConfig>): Promise<string | null> {
  const model = config.model || "gpt-4o-mini";
  const base = (config.baseUrl || (config.provider === "gemini"
    ? "https://generativelanguage.googleapis.com/v1beta/openai"
    : "https://api.openai.com/v1")).replace(/\/$/, "");
  const headers = { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" };
  const withFormat = await postJson(`${base}/chat/completions`, {
    model,
    temperature: 0.1,
    messages,
    response_format: { type: "json_object" },
  }, headers);
  if (withFormat.ok) return openAiText(withFormat.json);
  const plain = await postJson(`${base}/chat/completions`, { model, temperature: 0.1, messages }, headers);
  if (!plain.ok) {
    logError("OpenAI-compatible request failed", new Error(`HTTP ${plain.status}`));
    return null;
  }
  return openAiText(plain.json);
}

function openAiText(payload: unknown): string | null {
  const content = (payload as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content;
  return content ?? null;
}

async function postJson(url: string, body: unknown, headers: Record<string, string>): Promise<{ ok: boolean; status: number; json: unknown }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const json = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, json };
  } catch (error) {
    logError("AI provider request failed", error);
    return { ok: false, status: 0, json: null };
  }
}
