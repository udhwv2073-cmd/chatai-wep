// أدوات مساعدة عامة
export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

// كشف اللغة العربية لتحديد اتجاه النص تلقائياً (RTL/LTR)
const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
export function isArabic(text: string): boolean {
  if (!text) return false;
  // إذا كانت نسبة الأحرف العربية واضحة نعتبر الرسالة عربية
  const matches = text.match(/[\u0600-\u06FF]/g);
  if (!matches) return false;
  return matches.length / text.replace(/\s/g, "").length > 0.15 || ARABIC_REGEX.test(text.slice(0, 200));
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function conversationTitleFromMessage(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ").slice(0, 40);
  return clean.length < text.trim().length ? clean + "…" : clean || "محادثة جديدة";
}
