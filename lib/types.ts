// أنواع البيانات الأساسية — مصممة لتكون متوافقة مع قاعدة بيانات مستقبلية (SaaS)
// عند الانتقال لـ DB (مثل Prisma + Postgres) ستحتفظ بنفس الواجهات مع تغيير طبقة storage فقط.

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  model: string;
  pinned?: boolean;
}

export interface AgentSettings {
  baseURL: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
}

export const DEFAULT_SETTINGS: AgentSettings = {
  // القيمة الافتراضية لـ OpenAI. يمكنك وضع أي رابط متوافق مع OpenAI API:
  // OpenRouter → https://openrouter.ai/api/v1
  // Ollama → http://localhost:11434/v1
  // n8n / Flowise / LiteLLM → رابط الـ Chat Endpoint المتوافق مع /chat/completions
  baseURL: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  systemPrompt: "You are a helpful AI assistant. Answer clearly and concisely.",
};
