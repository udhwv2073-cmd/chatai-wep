import type { AgentSettings } from "./types";

/**
 * قائمة المزودين المعروفين — مصدر واحد للحقيقة (إعدادات + زر الموديل).
 * keyUrl روابط رسمية فقط لصفحات إنشاء المفاتيح، وتُترك فارغة إذا لم تكن مؤكدة.
 */
export interface ProviderPreset {
  id: string;
  label: string;
  baseURL: string;
  defaultModel: string;
  /** هل يحتاج مفتاحاً؟ المحليون لا يحتاجون */
  needsKey: boolean;
  keyUrl?: string;
  /** يعمل على جهاز المستخدم فقط (لا يصل إليه السيرفر المنشور) */
  local?: boolean;
}

export const CUSTOM_PROVIDER_ID = "custom";

export const PRESETS: ProviderPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    baseURL: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    needsKey: true,
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseURL: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    needsKey: true,
    keyUrl: "https://openrouter.ai/keys",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    baseURL: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    needsKey: true,
    keyUrl: "https://platform.deepseek.com/api_keys",
  },
  {
    id: "groq",
    label: "Groq",
    baseURL: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    needsKey: true,
    keyUrl: "https://console.groq.com/keys",
  },
  {
    id: "gemini",
    label: "Gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultModel: "gemini-2.0-flash",
    needsKey: true,
    keyUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "mistral",
    label: "Mistral",
    baseURL: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
    needsKey: true,
    keyUrl: "https://console.mistral.ai/api-keys",
  },
  {
    id: "together",
    label: "Together AI",
    baseURL: "https://api.together.xyz/v1",
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    needsKey: true,
    keyUrl: "https://api.together.ai/settings/api-keys",
  },
  {
    id: "xai",
    label: "xAI Grok",
    baseURL: "https://api.x.ai/v1",
    defaultModel: "grok-beta",
    needsKey: true,
    keyUrl: "https://console.x.ai",
  },
  {
    id: "perplexity",
    label: "Perplexity",
    baseURL: "https://api.perplexity.ai",
    defaultModel: "llama-3.1-sonar-small-128k-online",
    needsKey: true,
    keyUrl: "https://www.perplexity.ai/settings/api",
  },
  {
    id: "fireworks",
    label: "Fireworks",
    baseURL: "https://api.fireworks.ai/inference/v1",
    defaultModel: "accounts/fireworks/models/llama-v3p1-70b-instruct",
    needsKey: true,
    keyUrl: "https://fireworks.ai/account/api-keys",
  },
  {
    id: "cohere",
    label: "Cohere",
    baseURL: "https://api.cohere.ai/compatibility/v1",
    defaultModel: "command-r-plus",
    needsKey: true,
    keyUrl: "https://dashboard.cohere.com/api-keys",
  },
  {
    id: "opencode-zen",
    label: "OpenCode Zen",
    baseURL: "https://opencode.ai/zen/v1",
    defaultModel: "glm-5.1",
    needsKey: true,
    keyUrl: "https://opencode.ai/auth",
  },
  {
    id: "opencode-go",
    label: "OpenCode Go",
    baseURL: "https://opencode.ai/zen/go/v1",
    defaultModel: "glm-5.1",
    needsKey: true,
    keyUrl: "https://opencode.ai/auth",
  },
  {
    id: "ollama",
    label: "Ollama (محلي)",
    baseURL: "http://localhost:11434/v1",
    defaultModel: "llama3.1",
    needsKey: false,
    local: true,
  },
  {
    id: "lmstudio",
    label: "LM Studio (محلي)",
    baseURL: "http://localhost:1234/v1",
    defaultModel: "local-model",
    needsKey: false,
    local: true,
  },
  {
    id: "litellm",
    label: "LiteLLM",
    baseURL: "http://localhost:4000/v1",
    defaultModel: "gpt-4o-mini",
    needsKey: false,
    local: true,
  },
  {
    id: CUSTOM_PROVIDER_ID,
    label: "مخصص / n8n / Flowise",
    baseURL: "",
    defaultModel: "agent",
    needsKey: true,
  },
];

export function getPreset(id: string): ProviderPreset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/** اسم معروض لمزود، مع بديل معقول للمعرّفات غير المعروفة */
export function providerLabel(id: string): string {
  return getPreset(id)?.label ?? (id === CUSTOM_PROVIDER_ID ? "مخصص" : id);
}

function normURL(u: string): string {
  return u.trim().replace(/\/+$/, "").toLowerCase();
}

/** يعرف المزود من رابطه — للترحيل من الإصدار الأول */
export function matchProviderIdByBaseURL(baseURL: string): string | null {
  const n = normURL(baseURL ?? "");
  if (!n) return null;
  const hit = PRESETS.find((p) => p.baseURL && normURL(p.baseURL) === n);
  return hit ? hit.id : null;
}

/** شارة «مجاني» — كانت في SettingsModal وتُستخدم الآن في الخانتين */
export function isFreeModel(id: string): boolean {
  const s = id.toLowerCase();
  return (
    s.endsWith(":free") ||
    s.endsWith("-free") ||
    s.endsWith("/free") ||
    s.endsWith(" free") ||
    s.startsWith("free-") ||
    s.includes(":free:") ||
    s.includes("gemini-flash-1.5-8b")
  );
}

/** الاسم القصير للموديل: ما بعد آخر "/" بدون ":free" */
export function shortModelName(model: string): string {
  const base = (model || "").split("/").pop() ?? "";
  return base.replace(/:free$/i, "") || model;
}

/** اتصال مزود محدد — تُستخدم في أعمدة المقارنة التي لكل منها مزودها */
export function connectionFor(
  settings: AgentSettings,
  providerId: string,
  model: string
): { baseURL: string; apiKey: string; model: string; providerId: string } {
  const cfg = settings.providers?.[providerId];
  if (!cfg) {
    return { baseURL: "", apiKey: "", model: model || settings.model || "", providerId };
  }
  return {
    baseURL: cfg.baseURL,
    apiKey: cfg.apiKey,
    model: model || getPreset(providerId)?.defaultModel || "",
    providerId,
  };
}

/**
 * اتصال المزود النشط — يستخدمه useChat وطلب العنوان والمقارنة.
 * إن كان معرّف المزود غير موجود (بيانات قديمة/تالفة) يعود لافتراضي آمن.
 */
export function getActiveConnection(settings: AgentSettings): {
  baseURL: string;
  apiKey: string;
  model: string;
  providerId: string;
} {
  return connectionFor(settings, settings.activeProviderId, settings.model);
}

/** المزودون المتصلون فقط — لشرائح المنتقي */
export function connectedProviderIds(settings: AgentSettings): string[] {
  return Object.entries(settings.providers ?? {})
    .filter(([, c]) => c.status === "connected")
    .map(([id]) => id);
}
