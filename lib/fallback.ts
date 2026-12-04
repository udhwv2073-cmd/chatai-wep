"use client";

// السلسلة الاحتياطية — المرحلة 1.2
// تُنفَّذ في الواجهة عبر fetch مخصص لـ useChat، لأن المفاتيح محفوظة في المتصفح لكل مزود.
// نعيد المحاولة فقط قبل وصول أول جزء من البث على: 429 / 402 / 408 / 5xx أو خطأ شبكة.
// لا نعيد على 400 / 401 / 404. ولا نعيد بعد بدء البث. وتتوقف السلسلة عند إيقاف المستخدم.

import type { AgentSettings } from "./types";
import { connectionFor, getActiveConnection } from "./providers";

export interface FallbackAttempt {
  providerId: string;
  model: string;
  baseURL: string;
}

export const RETRYABLE_STATUS = new Set([429, 402, 408, 500, 502, 503, 504]);

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** رمز خطأ ثابت يطابق خادم /api/chat */
export function statusToCode(status: number): string {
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

/** سبب عربي قصير يعرض تحت الرد عند التحويل. */
export function reasonFor(status: number | null, network: boolean): string {
  if (network) return "تعذّر الوصول للمزود الأول";
  if (status === 429) return "الحد أو الرصيد (429)";
  if (status === 402) return "الدفع مطلوب (402)";
  if (status === 408) return "انتهت المهلة (408)";
  if (status !== null && status >= 500) return `خطأ المزود (${status})`;
  return `الخطأ (${status ?? "شبكة"})`;
}

function bodyWithConnection(rawBody: unknown, conn: { baseURL: string; apiKey: string; model: string }): string {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = typeof rawBody === "string" ? (JSON.parse(rawBody) as Record<string, unknown>) : { ...(rawBody as object) };
  } catch {
    parsed = {};
  }
  return JSON.stringify({ ...parsed, baseURL: conn.baseURL, apiKey: conn.apiKey, model: conn.model });
}

/**
 * يبني قائمة المحاولات: [النشط (أو اختيار الموجه)] + السلسلة الاحتياطية (بحد 4، بدون تكرار الأول).
 */
export function buildAttempts(
  settings: AgentSettings,
  override?: { providerId: string; model: string } | null
): FallbackAttempt[] {
  const first = override
    ? connectionFor(settings, override.providerId, override.model)
    : getActiveConnection(settings);
  const chain = (settings.fallbackChain ?? []).slice(0, 4);
  const out: FallbackAttempt[] = [
    { providerId: first.providerId, model: first.model, baseURL: first.baseURL },
  ];
  for (const e of chain) {
    const c = connectionFor(settings, e.providerId, e.model);
    if (!c.model) continue;
    if (c.providerId === out[0].providerId && c.model === out[0].model) continue;
    if (out.some((a) => a.providerId === c.providerId && a.model === c.model)) continue;
    out.push({ providerId: c.providerId, model: c.model, baseURL: c.baseURL });
  }
  return out;
}

export interface FallbackResult {
  response: Response;
  used: FallbackAttempt;
  fellBack: boolean;
  reason?: string;
}

/**
 * fetch مخصص لـ useChat: يجرّب السلسلة حتى أول استجابة ناجحة (قبل البث).
 * يُسجَّل `used` عبر onAttempt ليحفظه ChatWindow في الرسالة وسجل الاستهلاك.
 */
export async function fetchWithFallback(
  attempts: FallbackAttempt[],
  settings: AgentSettings,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  onAttempt?: (used: FallbackAttempt, fellBack: boolean, reason?: string) => void
): Promise<Response> {
  let lastError: unknown = null;
  let firstStatus: number | null = null;
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
    const cfg = settings.providers[a.providerId];
    const conn = { baseURL: cfg?.baseURL ?? a.baseURL, apiKey: cfg?.apiKey ?? "", model: a.model };
    const body = bodyWithConnection(init?.body, conn);
    try {
      const res = await fetch(input, { ...init, body });
      if (res.ok) {
        if (i > 0) onAttempt?.(a, true, reasonFor(firstStatus, false));
        else onAttempt?.(a, false);
        return res;
      }
      // غير قابل لإعادة المحاولة — أرجعه فوراً (400/401/403/404…)
      if (!isRetryableStatus(res.status)) {
        onAttempt?.(a, false);
        return res;
      }
      if (firstStatus === null) firstStatus = res.status;
      lastError = new Error(`HTTP ${res.status}`);
      // قابل للمحاولة وهناك بديل — جرّب التالي (استهلك body الخطأ حتى لا يتسرب)
      try {
        await res.text();
      } catch {
        // ignore
      }
      if (i === attempts.length - 1) {
        // لا بديل مختلف متبقٍ — أعد بناء استجابة خطأ بنفس الشكل المنظم للخادم،
        // مع ذكر السبب الحقيقي الأخير وعدد المحاولات الفعلية.
        const reason = reasonFor(res.status, false);
        return new Response(
          JSON.stringify({
            error: {
              code: statusToCode(res.status),
              message: `خطأ ${res.status}: تعذّر إتمام الطلب حتى بعد ${attempts.length} ${attempts.length === 1 ? "محاولة" : "محاولات"} — السبب الأخير: ${reason}.`,
            },
          }),
          {
            status: res.status,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
      continue;
    } catch (err) {
      if ((err as Error)?.name === "AbortError") throw err;
      lastError = err;
      if (i === attempts.length - 1) throw err;
      if (firstStatus === null) {
        onAttempt?.(a, true, reasonFor(null, true));
      }
      continue;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("fallback failed");
}
