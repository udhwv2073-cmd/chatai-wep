import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";

// يسمح بالتشغيل على Edge للاستجابة الأسرع (اختياري)
export const runtime = "edge";

interface ChatRequestBody {
  messages: CoreMessage[];
  // إعدادات الوكيل القادمة من الواجهة (Settings Modal)
  baseURL?: string;
  apiKey?: string;
  model?: string;
  systemPrompt?: string;
}

function normalizeBaseURL(raw?: string): string {
  const fallback = "https://api.openai.com/v1";
  if (!raw || !raw.trim()) return fallback;
  let url = raw.trim().replace(/\/+$/, "");
  // لو المستخدم لصق بدون https:// (مثل opencode.ai/zen/v1) نضيفها
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  // المستخدم قد يُدخل https://openai.com حسب الوصف — نحوّلها للمسار الصحيح
  if (url === "https://openai.com" || url === "https://www.openai.com") {
    return fallback;
  }
  return url.replace(/\/+$/, "");
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    const { messages } = body;

    if (!messages || !Array.isArray(messages)) {
      return Response.json({ error: "messages array is required" }, { status: 400 });
    }

    const baseURL = normalizeBaseURL(body.baseURL);
    const apiKey = body.apiKey?.trim() || process.env.OPENAI_API_KEY || "no-key-provided";
    const modelName = body.model?.trim() || "gpt-4o";
    const systemPrompt = body.systemPrompt?.trim();

    // عميل متوافق مع OpenAI — يعمل مع:
    // OpenAI / OpenRouter / Ollama / LiteLLM / Flowise (OpenAI-compatible) / n8n / OpenCode Zen-Go
    const provider = createOpenAI({ baseURL, apiKey });

    // موديلات OpenCode Zen من عائلة GPT-5/6 و Claude Fable تعمل فقط عبر /responses
    const needsResponsesEndpoint =
      /opencode\.ai\/zen/i.test(baseURL) && /^(gpt-(5|6)|claude-fable)/i.test(modelName);
    const languageModel = needsResponsesEndpoint
      ? provider.responses(modelName)
      : provider.chat(modelName);

    const result = streamText({
      model: languageModel,
      system: systemPrompt || undefined,
      messages,
    });

    return result.toDataStreamResponse();
  } catch (err: unknown) {
    console.error("[/api/chat] error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
