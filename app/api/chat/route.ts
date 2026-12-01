import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";

export const runtime = "edge";
export const maxDuration = 60;

interface ChatRequestBody {
  messages: CoreMessage[];
  baseURL?: string;
  apiKey?: string;
  model?: string;
  systemPrompt?: string;
}

const FALLBACK_BASE_URL = "https://api.openai.com/v1";

function normalizeBaseURL(raw?: string): string {
  if (!raw || !raw.trim()) return FALLBACK_BASE_URL;
  let url = raw.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url === "https://openai.com" || url === "https://www.openai.com") {
    return FALLBACK_BASE_URL;
  }
  return url.replace(/\/+$/, "");
}

/** هل الرابط وكيل/ويبهوك مخصص (n8n / Flowise) وليس مزود OpenAI قياسي؟ */
function isCustomAgentURL(baseURL: string): boolean {
  const s = baseURL.toLowerCase();
  return (
    s.includes("n8n") ||
    s.includes("flowise") ||
    s.includes("webhook") ||
    s.includes("your-agent-url") ||
    (!s.endsWith("/v1") && !s.includes("openai.com") && !s.includes("openrouter") &&
      !s.includes("groq") && !s.includes("together") && !s.includes("mistral") &&
      !s.includes("cohere") && !s.includes("fireworks") && !s.includes("perplexity") &&
      !s.includes("x.ai") && !s.includes("deepseek") && !s.includes("generativelanguage") &&
      !s.includes("opencode.ai") && !s.includes("localhost"))
  );
}

/** استخراج النص من رد وكيل غير قياسي (JSON/Text) */
function extractAgentText(data: unknown): string | null {
  if (typeof data === "string") {
    const t = data.trim();
    if (!t) return null;
    // قد يكون JSON نصي
    try {
      const parsed: unknown = JSON.parse(t);
      return extractAgentText(parsed) ?? t;
    } catch {
      return t;
    }
  }
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    const candidates = [
      o.output, o.text, o.response, o.message, o.content, o.answer, o.result, o.reply,
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.trim()) return c;
      if (c && typeof c === "object") {
        const nested = extractAgentText(c);
        if (nested) return nested;
      }
    }
    // صيغة OpenAI: { choices: [{ message: { content } }] }
    const choices = o.choices;
    if (Array.isArray(choices) && choices.length > 0) {
      const first = choices[0] as Record<string, unknown>;
      const msg = first.message as Record<string, unknown> | undefined;
      const content = msg?.content ?? first.text;
      if (typeof content === "string" && content.trim()) return content;
    }
    // LangChain/Flowise: { text: ... } داخل مصفوفة
    if (Array.isArray(o.data) && o.data.length > 0) {
      return extractAgentText(o.data[0]);
    }
  }
  return null;
}

/** تحويل نص عادي إلى Data Stream يفهمه useChat (ai v4) */
function textToDataStream(text: string): Response {
  const payload = `0:${JSON.stringify(text)}\n`;
  return new Response(payload, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}

function friendlyError(status: number, raw: string): string {
  if (status === 401 || status === 403)
    return "المفتاح (API Key) مرفوض من المزود (401/403). تحقق أن المفتاح صحيح وكامل وأنه يخص هذا المزود.";
  if (status === 404)
    return "الرابط أو الموديل غير موجود (404). تحقق من Base URL واسم الموديل — اضغط «اختبار الربط» في الإعدادات لجلب القائمة الصحيحة.";
  if (status === 429)
    return "تجاوزت حد الاستخدام (429). انتظر قليلاً أو تحقق من رصيدك لدى المزود.";
  if (status === 400)
    return `طلب مرفوض من المزود (400): ${raw.slice(0, 300)}`;
  if (status >= 500)
    return "خطأ من خوادم المزود — حاول مجدداً بعد قليل.";
  return raw.slice(0, 300) || "خطأ غير معروف من المزود.";
}

export async function POST(req: Request) {
  let parsed: ChatRequestBody;
  try {
    parsed = (await req.json()) as ChatRequestBody;
  } catch {
    // نص عادي (وليس JSON) ليظهر مباشرة في error.message لدى useChat
    return new Response("طلب غير صالح (JSON).", { status: 400 });
  }

  const { messages } = parsed;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return new Response("messages array is required", { status: 400 });
  }
  if (messages.length > 100) {
    return new Response("عدد الرسائل كبير جداً.", { status: 400 });
  }

  const baseURL = normalizeBaseURL(parsed.baseURL);
  const rawKey = parsed.apiKey?.trim() || process.env.OPENAI_API_KEY?.trim() || "";
  const modelName = parsed.model?.trim().slice(0, 200) || "gpt-4o-mini";
  const systemPrompt = parsed.systemPrompt?.trim().slice(0, 4000);

  const provider = createOpenAI({
    baseURL,
    apiKey: rawKey || "no-key-provided",
  });

  const needsResponsesEndpoint =
    /opencode\.ai\/zen/i.test(baseURL) && /^(gpt-(5|6)|claude-fable)/i.test(modelName);
  const languageModel = needsResponsesEndpoint
    ? provider.responses(modelName)
    : provider.chat(modelName);

  // 1) المسار الأساسي: Streaming عبر مزود OpenAI-compatible
  try {
    const result = streamText({
      model: languageModel,
      system: systemPrompt || undefined,
      messages,
    });
    return result.toDataStreamResponse();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[/api/chat] stream setup error:", message);

    // 2) Fallback: وكيل مخصص (n8n/Flowise/Webhook) يرد JSON/Text بدون Streaming
    if (isCustomAgentURL(baseURL)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 45000);
        const res = await fetch(baseURL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(rawKey ? { Authorization: `Bearer ${rawKey}` } : {}),
          },
          body: JSON.stringify({ messages, model: modelName, systemPrompt }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));

        if (res.ok) {
          const ct = res.headers.get("content-type") ?? "";
          const text = ct.includes("application/json")
            ? extractAgentText(await res.json().catch(() => null)) ?? ""
            : (await res.text().catch(() => "")).trim();
          if (text) return textToDataStream(text);
        }
      } catch (fallbackErr) {
        console.error("[/api/chat] agent fallback error:", fallbackErr);
      }
    }

    // 3) خطأ واضح للواجهة بدل التعليق — نص عادي ليظهر في بطاقة الخطأ كما هو
    const statusMatch = /status\s*(\d{3})/i.exec(message);
    const status = statusMatch ? parseInt(statusMatch[1], 10) : 500;
    return new Response(friendlyError(status, message), { status: 500 });
  }
}
