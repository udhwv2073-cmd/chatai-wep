export const runtime = "edge";

interface ModelsRequestBody {
  baseURL?: string;
  apiKey?: string;
}

function normalizeBaseURL(raw?: string): string {
  const fallback = "https://api.openai.com/v1";
  if (!raw || !raw.trim()) return fallback;
  let url = raw.trim().replace(/\/+$/, "");
  // لو المستخدم لصق بدون https:// (مثل opencode.ai/zen/v1) نضيفها
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  if (url === "https://openai.com" || url === "https://www.openai.com") {
    return fallback;
  }
  return url.replace(/\/+$/, "");
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ModelsRequestBody;
    const baseURL = normalizeBaseURL(body.baseURL);
    const apiKey = body.apiKey?.trim() || process.env.OPENAI_API_KEY || "";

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
        { status: 200 }
      );
    }

    const data = await res.json();
    // الصيغة المعتادة: { data: [{ id, ... }] } — ندعم أيضاً المصفوفة المباشرة أو صيغة Ollama { models: [{ name }] }
    let ids: string[] = [];
    const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;
    if (Array.isArray(data?.data)) {
      ids = data.data.map((m: { id?: string }) => m?.id).filter(isStr);
    } else if (Array.isArray(data)) {
      ids = data.map((m: { id?: string; name?: string }) => m?.id ?? m?.name).filter(isStr);
    } else if (Array.isArray(data?.models)) {
      ids = data.models
        .map((m: { id?: string; name?: string }) => m?.id ?? m?.name)
        .filter(isStr);
    }

    ids = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b));

    return Response.json({ ok: true, baseURL, count: ids.length, models: ids });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json({ ok: false, error: `تعذر الوصول للرابط: ${message}` }, { status: 200 });
  }
}
