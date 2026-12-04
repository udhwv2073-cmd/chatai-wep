// تحليل رسالة خطأ useChat — مشترك بين ChatWindow وCompareView.
// يدعم الشكل المنظم الجديد { error: { code, message } } والشكل القديم
// { error: "..." } والنص الخام. لا يعيد المفتاح أبداً (الخادم لا يرسله أصلاً).

export function parseChatError(raw: string): { message: string; status?: number } {
  const fallback = raw.trim() || "حدث خطأ من المزود.";
  const statusOf = (text: string): number | undefined => {
    const m = /\b(4\d\d|5\d\d)\b/.exec(text) ?? /status\s*(\d{3})/i.exec(text);
    return m ? parseInt(m[1], 10) : undefined;
  };
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    const e = parsed?.error;
    if (typeof e === "string" && e.trim()) {
      const st = statusOf(e);
      return st ? { message: e, status: st } : { message: e };
    }
    if (e && typeof e === "object") {
      const msg = (e as { message?: unknown }).message;
      if (typeof msg === "string" && msg.trim()) {
        const st = statusOf(msg);
        return st ? { message: msg, status: st } : { message: msg };
      }
    }
  } catch {
    // ليست JSON كاملة — جرّب استخراج حقل message/error بـ regex
  }
  const m =
    /"message"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(raw) ??
    /"error"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(raw);
  if (m) {
    try {
      const s = JSON.parse(`"${m[1]}"`) as string;
      const st = statusOf(s) ?? statusOf(raw);
      return st ? { message: s, status: st } : { message: s };
    } catch {
      // تجاهل وواصل للرسالة الخام
    }
  }
  const st = statusOf(raw);
  return st ? { message: fallback, status: st } : { message: fallback };
}
