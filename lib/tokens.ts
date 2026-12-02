// تقدير التوكنز والتكلفة — heuristic خفيف بدون مكتبات.
// القاعدة: الإنجليزية ~4 أحرف/توكن، العربية ~2.2 حرف/توكن (تقديري للعرض فقط).

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  const arabic = (text.match(ARABIC_RE) ?? []).length;
  const other = Math.max(0, text.length - arabic);
  return Math.ceil(arabic / 2.2 + other / 4);
}

export function estimateMessagesTokens(texts: string[]): number {
  return texts.reduce((sum, t) => sum + estimateTokens(t), 0);
}

// سعر تقريبي لكل 1K توكن (إدخال) بالدولار — لأشهر الموديلات. غير معروف = null.
const PRICE_PER_1K: { match: RegExp; price: number }[] = [
  { match: /gpt-4o-mini/i, price: 0.00015 },
  { match: /gpt-4o\b/i, price: 0.0025 },
  { match: /gpt-4\.1-mini/i, price: 0.0004 },
  { match: /gpt-4\.1\b/i, price: 0.002 },
  { match: /claude.*haiku/i, price: 0.00025 },
  { match: /claude.*sonnet/i, price: 0.003 },
  { match: /gemini.*flash/i, price: 0.00035 },
  { match: /llama|mistral|qwen|deepseek|free/i, price: 0 },
];

export function pricePer1K(model: string): number | null {
  for (const p of PRICE_PER_1K) {
    if (p.match.test(model)) return p.price;
  }
  return null;
}

export function estimateCostUSD(tokens: number, model: string): number | null {
  const price = pricePer1K(model);
  if (price === null) return null;
  return (tokens / 1000) * price;
}

export function formatCost(cost: number | null): string {
  if (cost === null) return "السعر غير معروف لهذا الموديل";
  if (cost === 0) return "مجاني تقريباً";
  if (cost < 0.01) return `~$${cost.toFixed(4)}`;
  return `~$${cost.toFixed(3)}`;
}
