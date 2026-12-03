"use client";

// اختيار الموديل تلقائياً — تصنيف محلي بدون استدعاء موديل (المرحلة 1.3).
// القاعدة: السؤال \"قوي\" إذا فيه كود، أو أكثر من 600 حرف، أو مرفقات،
// أو كلمات (حلّل، قارن، اكتب برنامج، خطة، استنتج، برهن)، أو استمرار لمحادثة قوية.

const STRONG_WORDS = ["حلّل", "حلل", "قارن", "اكتب برنامج", "اكتب كود", "خطة", "استنتج", "برهن", "اشرح بالتفصيل", "بحث", "تحليل", "compare", "analyze", "prove", "plan"];

const CODE_RE = /(```|function\s+\w|const\s+\w+\s*=|class\s+\w|def\s+\w+\(|import\s+[\w.]+|from\s+\S+\s+import|<\w+>|SELECT\s+|public\s+static|#include)/i;

export type RouterLevel = "fast" | "strong";

export function classifyQuery(text: string, hasAttachments: boolean, historyWasStrong: boolean): RouterLevel {
  const t = (text ?? "").trim();
  if (hasAttachments) return "strong";
  if (t.length >= 600) return "strong";
  if (CODE_RE.test(t)) return "strong";
  const low = t.toLowerCase();
  for (const w of STRONG_WORDS) {
    if (low.includes(w.toLowerCase())) return "strong";
  }
  if (historyWasStrong && t.length > 0) return "strong";
  return "fast";
}

/** هل كانت المحادثة قوية؟ يكفي أن آخر رد اختير له المستوى القوي. */
export function historyWasStrong(lastLevel?: RouterLevel | null): boolean {
  return lastLevel === "strong";
}
