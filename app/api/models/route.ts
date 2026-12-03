export const runtime = "edge";

interface ModelsRequestBody {
  baseURL?: string;
  apiKey?: string;
}

function normalizeBaseURL(raw?: string): string {
  const fallback = "https://api.openai.com/v1";
  if (!raw || !raw.trim()) return fallback;
  let url = raw.trim().slice(0, 500).replace(/\/+$/, "");
  // لو المستخدم لصق بدون https:// (مثل opencode.ai/zen/v1) نضيفها
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url === "https://openai.com" || url === "https://www.openai.com") {
    return fallback;
  }
  return url.replace(/\/+$/, "");
}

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
  if (
    host === "169.254.169.254" ||
    host === "metadata.google.internal" ||
    host === "metadata.google.com"
  ) {
    return "هذا العنوان محجوب (ميتاداتا سحابية).";
  }
  return null;
}

export async function POST(req: Request) {
  let rawBaseURL = "";
  try {
    const body = (await req.json()) as ModelsRequestBody;
    rawBaseURL = body.baseURL || "";
    const baseURL = normalizeBaseURL(body.baseURL);
    const blocked = baseURLBlockedReason(baseURL);
    if (blocked) {
      return Response.json({ ok: false, error: blocked }, { status: 400 });
    }
    // مفتاح البيئة يخص OpenAI فقط — لا ترسله لمزود آخر فيسبب 401 مضللاً
    const isOpenAI = baseURL.includes("api.openai.com");
    const apiKey = body.apiKey?.trim() || (isOpenAI ? process.env.OPENAI_API_KEY || "" : "");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    // معظم المزودات المتوافقة مع OpenAI تكشف GET {baseURL}/models
    const triedUrls: string[] = [];
    const candidates = [`${baseURL}/models`];
    // لو الرابط بدون لاحقة /v1 (مثل https://api.perplexity.ai أو http://localhost:11434)
    // جرّب أيضاً بإضافة /v1 — كثير من المزودات تخدم القائمة هناك
    if (!/\/v1$/i.test(baseURL)) candidates.push(`${baseURL}/v1/models`);
    let res: Response | null = null;
    let lastText = "";
    for (const u of candidates) {
      triedUrls.push(u);
      try {
        res = await fetch(u, { headers });
        if (res.ok) break;
        lastText = await res.text().catch(() => "");
      } catch (e) {
        lastText = e instanceof Error ? e.message : "fetch failed";
      }
    }

    if (!res || !res.ok) {
      const status = res?.status ?? 0;
      // حالة HTTP حقيقية للواجهة: 401 للمفتاح، 404 للقائمة، 502 لعطل المزود/الشبكة
      const httpStatus = status === 401 || status === 403 ? 401 : status === 404 ? 404 : 502;
      return Response.json(
        {
          ok: false,
          status,
          tried: triedUrls,
          error:
            status === 401 || status === 403
              ? `المفتاح مرفوض (401/403). تأكد أن الـ API Key يخص هذا المزود وأنه كامل بدون مسافات. الرابط المجرّب: ${triedUrls[0]}`
              : status === 404
                ? `هذا الرابط لا يكشف قائمة /models (404). تحقق أن الـ Base URL ينتهي بـ /v1 إن كان مزود OpenAI-compatible، أو أن الوكيل يدعم GET /models. المجرّب: ${triedUrls.join(" , ")}`
                : `فشل الاتصال (${status || "شبكة"}): ${(lastText || res?.statusText || "").slice(0, 500)} — المجرّب: ${triedUrls.join(" , ")}`,
        },
        { status: httpStatus }
      );
    }

    const data = await res.json();
    // الصيغة المعتادة: { data: [{ id, pricing?: {prompt, completion} }] } — ندعم أيضاً المصفوفة المباشرة أو صيغة Ollama { models: [{ name }] }
    let ids: string[] = [];
    const pricing: Record<string, { prompt: number; completion: number }> = {};
    const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
    // OpenRouter يعيد pricing كنص لكل توكن (مثل "0.00000015") — نحوّله لسعر لكل مليون توكن
    const toPerMillion = (v: unknown): number | null => {
      const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
      if (!Number.isFinite(n) || n < 0) return null;
      // قيم OpenRouter لكل توكن صغيرة جداً (<0.01) — نضربها بمليون لتوحيد الوحدة
      return n < 0.01 ? n * 1_000_000 : n;
    };
    const collectPricing = (m: { id?: string; name?: string; pricing?: { prompt?: unknown; completion?: unknown } }) => {
      const id = m?.id ?? m?.name;
      if (!isStr(id) || !m?.pricing) return;
      const pp = toPerMillion(m.pricing.prompt);
      const cp = toPerMillion(m.pricing.completion);
      if (pp !== null && cp !== null) pricing[id] = { prompt: pp, completion: cp };
    };
    if (Array.isArray(data?.data)) {
      ids = data.data.map((m: { id?: string }) => m?.id).filter(isStr);
      for (const m of data.data) collectPricing(m);
    } else if (Array.isArray(data)) {
      ids = data.map((m: { id?: string; name?: string }) => m?.id ?? m?.name).filter(isStr);
      for (const m of data) collectPricing(m);
    } else if (Array.isArray(data?.models)) {
      ids = data.models
        .map((m: { id?: string; name?: string }) => m?.id ?? m?.name)
        .filter(isStr);
      for (const m of data.models) collectPricing(m);
    }

    ids = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b));

    return Response.json({
      ok: true,
      baseURL,
      count: ids.length,
      models: ids,
      ...(Object.keys(pricing).length ? { pricing } : {}),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const isLocal = /localhost|127\.0\.0\.1|192\.168\.|\.local/i.test(rawBaseURL);
    return Response.json(
      {
        ok: false,
        error: isLocal
          ? `تعذر الوصول للخادم المحلي (${message}). تأكد أن Ollama/LM Studio يعمل، وأن التطبيق يعمل محلياً — النسخ المنشورة على الإنترنت لا تصل إلى localhost على جهازك.`
          : `تعذر الوصول للرابط: ${message}`,
      },
      { status: 502 }
    );
  }
}
