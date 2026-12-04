import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";

// يعمل على Node.js لا Edge: حزمة Edge (sandbox) تفشل تحميلها في بيئة التطوير على
// ويندوز عندما يحتوي مسار المشروع مسافة (TypeError: Cannot read properties of
// undefined reading 'default' داخل edge-server)، فيعيد 500 صفحة HTML بدل JSON
// قبل الوصول لأي مزود — فتتعطل معه السلسلة الاحتياطية كلها. البث يعمل على
// Node.js أيضاً (ReadableStream)، فلا حاجة لـ Edge هنا.
export const runtime = "nodejs";
export const maxDuration = 60;

interface Attachment {
  name?: string;
  contentType?: string;
  url: string;
}

type UIMessage = CoreMessage & { experimental_attachments?: Attachment[] };

interface ChatRequestBody {
  messages: UIMessage[];
  baseURL?: string;
  apiKey?: string;
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

const MAX_IMAGE_ATTACHMENTS = 4;

/** يزيل الصور من الرسائل (للأكيد على حجم الطلب لمسارات الوكلاء) */
function textOnlyMessages(messages: UIMessage[]): CoreMessage[] {
  return messages.map((m) => {
    const atts = m.experimental_attachments ?? [];
    if (!atts.length) {
      const { experimental_attachments: _drop, ...rest } = m;
      void _drop;
      return rest as CoreMessage;
    }
    const note = `\n\n[مرفقات: ${atts.map((a) => a.name ?? "صورة").join(", ")}]`;
    const content = typeof m.content === "string" ? `${m.content}${note}` : m.content;
    const { experimental_attachments: _drop, ...rest } = m;
    void _drop;
    return { ...rest, content } as CoreMessage;
  });
}

const FALLBACK_BASE_URL = "https://api.openai.com/v1";

function normalizeBaseURL(raw?: string): string {
  if (!raw || !raw.trim()) return FALLBACK_BASE_URL;
  let url = raw.trim().slice(0, 500).replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url === "https://openai.com" || url === "https://www.openai.com") {
    return FALLBACK_BASE_URL;
  }
  return url.replace(/\/+$/, "");
}

/**
 * مفتاح الخادم (من env) حسب المزود — يُستخدم فقط عند غياب مفتاح المتصفح.
 * القيم تُقرأ من أسماء البيئة الموثقة في .env.example. يعيد "" عند غيابها.
 */
function serverKeyFor(baseURL: string): string {
  const s = baseURL.toLowerCase();
  const table: Array<[string, string[]]> = [
    ["api.openai.com", ["OPENAI_API_KEY"]],
    ["openrouter", ["OPENROUTER_API_KEY"]],
    ["api.deepseek.com", ["DEEPSEEK_API_KEY"]],
    ["api.groq.com", ["GROQ_API_KEY"]],
    ["generativelanguage.googleapis", ["GOOGLE_GENERATIVE_AI_API_KEY", "GEMINI_API_KEY"]],
    ["api.mistral.ai", ["MISTRAL_API_KEY"]],
    ["api.together.xyz", ["TOGETHER_API_KEY"]],
    ["api.x.ai", ["XAI_API_KEY"]],
    ["api.perplexity.ai", ["PERPLEXITY_API_KEY"]],
    ["api.fireworks.ai", ["FIREWORKS_API_KEY"]],
    ["api.cohere.ai", ["COHERE_API_KEY"]],
    ["opencode.ai", ["OPENCODE_ZEN_API_KEY"]],
  ];
  for (const [match, names] of table) {
    if (s.includes(match)) {
      for (const n of names) {
        const v = process.env[n]?.trim();
        if (v) return v;
      }
      return "";
    }
  }
  return "";
}

/** حارس SSRF: يمنع البروتوكولات الخطيرة وعناوين الميتاداتا السحابية وuserinfo */
function baseURLBlockedReason(baseURL: string): string | null {
  let u: URL;
  try {
    u = new URL(baseURL);
  } catch {
    return "رابط غير صالح.";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return "البروتوكول غير مسموح — استخدم http(s) فقط.";
  }
  if (u.username || u.password) {
    return "الرابط يحتوي بيانات اعتماد — غير مسموح.";
  }
  const host = u.hostname.toLowerCase();
  const blockedHosts = new Set([
    "169.254.169.254",
    "metadata.google.internal",
    "metadata.google.com",
    "instance-data",
    "instance-data-compute",
  ]);
  if (blockedHosts.has(host)) {
    return "هذا العنوان محجوب (ميتاداتا سحابية).";
  }
  // منع الترميز الخادع لـ 169.254.169.254 (عشري/ثماني/hex)
  if (/^(2130706433|0x7f000001|017700000001)$/.test(host.replace(/\./g, ""))) {
    return "هذا العنوان محجوب.";
  }
  return null;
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
  const clean = raw.slice(0, 300).trim();
  if (status === 401 || status === 403)
    return `خطأ ${status}: المفتاح غير صالح أو مرفوض من المزود. تحقق أن المفتاح صحيح وكامل وأنه يخص هذا المزود.`;
  if (status === 404)
    return `خطأ 404: الموديل أو الرابط غير موجود. تحقق من Base URL واسم الموديل — اضغط «اختبار الربط» في الإعدادات لجلب القائمة الصحيحة.`;
  if (status === 429)
    return `خطأ 429: تجاوزت حد الاستخدام أو الرصيد. انتظر قليلاً أو تحقق من رصيدك لدى المزود.`;
  if (status === 400) return `خطأ 400: طلب مرفوض من المزود${clean ? ` — ${clean}` : ""}.`;
  if (status >= 500)
    return `خطأ ${status}: مشكلة عند خوادم المزود — حاول مجدداً بعد قليل.`;
  return clean ? `خطأ ${status}: ${clean}` : `خطأ ${status}: خطأ غير معروف من المزود.`;
}

/**
 * يستخرج حالة HTTP من خطأ AI SDK (APICallError.statusCode) أولاً ثم من نص
 * الرسالة، ويفترض 500. ضروري لأن رسائل مثل "Incorrect API key" من OpenAI
 * لا تتضمن رقم الحالة نصياً رغم أن upstream يعيد 401 فعلاً.
 */
function statusFromError(error: unknown, message: string): number {
  const sc = (error as { statusCode?: unknown } | null)?.statusCode;
  if (typeof sc === "number" && sc >= 400 && sc <= 599) return sc;
  const m = /status\s*(\d{3})/i.exec(message);
  const s = m ? parseInt(m[1], 10) : 500;
  return s >= 400 && s <= 599 ? s : 500;
}

/** رمز خطأ ثابت للواجهة والسجلات */
function statusToCode(status: number): string {
  if (status === 400) return "bad_request";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 404) return "not_found";
  if (status === 408) return "timeout";
  if (status === 402) return "payment_required";
  if (status === 413) return "payload_too_large";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "provider_error";
  return "server_error";
}

/** اسم المزود للتشخيص — الـ host فقط، بدون أي أسرار */
function providerName(baseURL: string): string {
  try {
    return new URL(baseURL).hostname.slice(0, 100);
  } catch {
    return "unknown";
  }
}

/**
 * خطأ JSON عربي موحد: { error: { code, message, provider } } — يلتقطه useChat
 * في error.message وتعرضه الواجهة. لا يتضمن المفتاح أبداً (لا هنا ولا في السجلات).
 */
function jsonErr(message: string, status: number, baseURL?: string) {
  const safe = status >= 400 && status <= 599 ? status : 500;
  return Response.json(
    {
      error: {
        code: statusToCode(safe),
        message,
        ...(baseURL ? { provider: providerName(baseURL) } : {}),
      },
    },
    { status: safe }
  );
}

export async function POST(req: Request) {
  try {
    return await handleChat(req);
  } catch (err) {
    console.error("[/api/chat] unexpected error:", err instanceof Error ? err.message : String(err));
    return jsonErr("خطأ غير متوقع في الخادم — حاول مجدداً بعد قليل.", 500);
  }
}

async function handleChat(req: Request) {
  // حدّ إجمالي لحجم الطلب (الصور data URLs قد تصل ~12MB) — ارفض المبكر قبل التحليل
  const contentLength = req.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > 15 * 1024 * 1024) {
    return jsonErr("حجم الطلب كبير جداً (الحد 15MB) — قلل عدد/حجم المرفقات.", 413);
  }
  let parsed: ChatRequestBody;
  try {
    parsed = (await req.json()) as ChatRequestBody;
  } catch {
    return jsonErr("طلب غير صالح (JSON).", 400);
  }

  const { messages } = parsed;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return jsonErr("مصفوفة الرسائل (messages) مطلوبة وغير فارغة.", 400);
  }
  if (messages.length > 100) {
    return jsonErr("عدد الرسائل كبير جداً — ابدأ محادثة جديدة.", 400);
  }

  // حدّ آمن للصور المرفقة (data URLs) — يمنع تجاوز حدود الخادم
  // المرفقات النصية تُضمَّن في نص الرسالة (url فارغ) ولا تُحتسب هنا
  let imageCount = 0;
  let totalAttachmentChars = 0;
  for (const m of messages) {
    for (const a of m.experimental_attachments ?? []) {
      if (!a || typeof a.url !== "string" || !a.url.startsWith("data:image")) continue;
      imageCount++;
      totalAttachmentChars += a.url.length;
    }
  }
  // نظّف المرفقات قبل المزود: الصور فقط (النصية مضمَّنة أصلاً في المحتوى)
  const cleanMessages = messages.map((m) => {
    const imgs = (m.experimental_attachments ?? []).filter(
      (a) => a && typeof a.url === "string" && a.url.startsWith("data:image")
    );
    if (imgs.length === (m.experimental_attachments ?? []).length) return m;
    if (!imgs.length) {
      const { experimental_attachments: _drop, ...rest } = m;
      void _drop;
      return rest as UIMessage;
    }
    return { ...m, experimental_attachments: imgs };
  });
  if (imageCount > MAX_IMAGE_ATTACHMENTS) {
    return jsonErr(`الحد الأقصى ${MAX_IMAGE_ATTACHMENTS} صور مرفقة في الطلب.`, 400);
  }
  if (totalAttachmentChars > 12_000_000) {
    return jsonErr("حجم الصور المرفقة كبير جداً — استخدم صوراً أصغر.", 413);
  }

  const baseURL = normalizeBaseURL(parsed.baseURL);
  const blocked = baseURLBlockedReason(baseURL);
  if (blocked) {
    return jsonErr(blocked, 400, baseURL);
  }
  // مفاتيح الخادم (env) حسب المزود — تُستخدم فقط عند غياب مفتاح المتصفح.
  // «مفتاحي الخاص» من الواجهة يبقى مدعوماً ويُقدَّم دائماً عند وجوده.
  // لا يُرسل مفتاح مزودٍ لآخر فيسبب 401 مضللاً.
  const rawKey = parsed.apiKey?.trim() || serverKeyFor(baseURL);
  const modelName = parsed.model?.trim().slice(0, 200) || "gpt-4o-mini";
  const systemPrompt = parsed.systemPrompt?.trim().slice(0, 4000);
  const temperature =
    typeof parsed.temperature === "number" && Number.isFinite(parsed.temperature)
      ? Math.min(2, Math.max(0, parsed.temperature))
      : undefined;
  const maxTokens =
    typeof parsed.maxTokens === "number" && Number.isFinite(parsed.maxTokens)
      ? Math.min(16000, Math.max(1, Math.floor(parsed.maxTokens)))
      : undefined;

  const provider = createOpenAI({
    baseURL,
    apiKey: rawKey || "no-key-provided",
  });

  const needsResponsesEndpoint =
    /opencode\.ai\/zen/i.test(baseURL) && /^(gpt-(5|6)|claude-fable)/i.test(modelName);
  const languageModel = needsResponsesEndpoint
    ? provider.responses(modelName)
    : provider.chat(modelName);

  // الوكلاء المخصصون (n8n/Flowise/Webhook) يردون JSON/Text بدون Streaming —
  // نجرّبهم أولاً لأن streamText لا يرمي لحظياً (الخطأ يحدث أثناء الستريم).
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
        // الوكلاء لا يفهمون data URLs — نرسل النص مع أسماء المرفقات فقط
        body: JSON.stringify({ messages: textOnlyMessages(messages), model: modelName, systemPrompt }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (res.ok) {
        const ct = res.headers.get("content-type") ?? "";
        const text = ct.includes("application/json")
          ? extractAgentText(await res.json().catch(() => null)) ?? ""
          : (await res.text().catch(() => "")).trim();
        if (text) return textToDataStream(text);
        // رد فارغ من الوكيل — لا نكمل لـ streamText حتى لا نضلل المستخدم
        return jsonErr("الوكيل رد بنجاح لكن بدون نص — تحقق من مخرجات الـ workflow.", 502, baseURL);
      }
      const errText = await res.text().catch(() => "");
      return jsonErr(friendlyError(res.status, errText), res.status, baseURL);
    } catch (fallbackErr) {
      // بدون المفتاح: نسجل الرابط والرسالة فقط
      console.error("[/api/chat] agent fetch error:", {
        baseURL,
        message: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
      });
      return jsonErr("خطأ 502: تعذر الوصول للوكيل — تحقق من الرابط وأن الـ workflow نشط.", 502, baseURL);
    }
  }

  // المسار الأساسي: Streaming عبر مزود OpenAI-compatible
  try {
    const result = streamText({
      model: languageModel,
      system: systemPrompt || undefined,
      messages: cleanMessages,
      temperature,
      maxTokens,
      // أخطاء الستريم تحدث أثناء القراءة لا لحظة الإنشاء — نحوّلها لرسالة عربية
      onError({ error }) {
        // سجل كامل للتشخيص — بدون المفتاح أبداً (error لا يحتويه، ونتجنب طباعته هنا)
        console.error("[/api/chat] stream error:", {
          baseURL,
          model: modelName,
          message: error instanceof Error ? error.message : String(error),
        });
      },
    });
    return result.toDataStreamResponse({
      getErrorMessage: (error) => {
        const message = error instanceof Error ? error.message : "Unknown error";
        const status = statusFromError(error, message);
        return JSON.stringify({
          error: { code: statusToCode(status), message: friendlyError(status, message) },
        });
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    // سجل كامل بدون المفتاح
    console.error("[/api/chat] stream setup error:", { baseURL, model: modelName, message });
    // خطأ واضح للواجهة بدل التعليق — JSON يلتقطه useChat وتعرضه بطاقة الخطأ
    const status = statusFromError(err, message);
    return jsonErr(friendlyError(status, message), status, baseURL);
  }
}
