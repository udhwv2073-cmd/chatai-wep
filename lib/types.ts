// أنواع البيانات الأساسية — مصممة لتكون متوافقة مع قاعدة بيانات مستقبلية (SaaS)
// عند الانتقال لـ DB (مثل Prisma + Postgres) ستحتفظ بنفس الواجهات مع تغيير طبقة storage فقط.

export interface MessageAttachment {
  name: string;
  contentType: string;
  url: string; // data URL (صورة مضغوطة) — فارغ للمرفقات النصية
  text?: string; // محتوى الملفات النصية (مقتطع) — يُضمَّن في نص الرسالة عند الإرسال
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: number;
  attachments?: MessageAttachment[];
}

export interface Conversation {
  id: string;
  title: string;
  /** مصدر العنوان: احتياطي مولّد محلياً، مولّد ذكي، أو يدوي — اليدوي لا يُستبدل أبداً */
  titleSource?: "fallback" | "ai" | "manual";
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  model: string;
  pinned?: boolean;
  folder?: string;
}

/** إعدادات مزود واحد — كل مزود يحتفظ بمفتاحه وقائمة موديلاته */
export interface ProviderConfig {
  apiKey: string;
  /** يُنسخ من قائمة المزودين، ويُعدَّل فقط في المزود المخصص */
  baseURL: string;
  status: "connected" | "error" | "untested";
  models: string[];
  modelsFetchedAt?: number;
  lastError?: string;
}

export interface AgentSettings {
  providers: Record<string, ProviderConfig>;
  activeProviderId: string;
  model: string;
  /** آخر 5 اختيارات (مزود + موديل) */
  recentModels: { providerId: string; model: string }[];
  systemPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export const DEFAULT_SYSTEM_PROMPT =
  "أنت مساعد ذكي مفيد. أجب بالعربية الفصحى المبسطة بوضوح واختصار، ما لم يطلب المستخدم لغة أخرى.";

export const SYSTEM_TEMPLATES: { label: string; prompt: string }[] = [
  { label: "مساعد عام", prompt: DEFAULT_SYSTEM_PROMPT },
  {
    label: "بريد رسمي",
    prompt:
      "أنت مساعد كتابة رسمية بالعربية. اكتب بأسلوب مهني مهذب ومنظم: تحية، صلب الموضوع بنقاط واضحة، وخاتمة بطلب إجراء. صحح الأخطاء اللغوية تلقائياً.",
  },
  {
    label: "مدقق لغوي",
    prompt:
      "أنت مدقق لغوي عربي محترف. صحح الإملاء والنحو والترقيم، واشرح كل تصحيح باختصار، ثم اعرض النص المصحح كاملاً.",
  },
  {
    label: "مبرمج",
    prompt:
      "أنت مبرمج خبير. أجب بكود نظيف مع شرح مختصر، واذكر الحالات الحدية والتعقيد الزمني عند الحاجة. فضّل الأمثلة العملية.",
  },
];

export const DEFAULT_SETTINGS: AgentSettings = {
  // مزود واحد جاهز (OpenAI) بمفتاح فارغ — يُضاف غيره من الإعدادات ← المزودون
  providers: {
    openai: {
      apiKey: "",
      baseURL: "https://api.openai.com/v1",
      status: "untested",
      models: [],
    },
  },
  activeProviderId: "openai",
  model: "gpt-4o-mini",
  recentModels: [],
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  temperature: 0.7,
  maxTokens: 2000,
};
