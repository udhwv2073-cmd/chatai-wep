"use client";

import { useEffect, useMemo, useState } from "react";
import { X, KeyRound, Link2, Bot, SlidersHorizontal, PlugZap, CheckCircle2, XCircle, Loader2, Gift, Search, RefreshCw } from "lucide-react";
import { AgentSettings } from "@/lib/types";

interface Props {
  open: boolean;
  initial: AgentSettings;
  onClose: () => void;
  onSave: (s: AgentSettings) => void;
}

const PRESETS: { label: string; baseURL: string; model: string }[] = [
  { label: "OpenAI", baseURL: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { label: "OpenRouter", baseURL: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  { label: "DeepSeek", baseURL: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { label: "Groq", baseURL: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { label: "Gemini", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", model: "gemini-2.0-flash" },
  { label: "Mistral", baseURL: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  { label: "Together AI", baseURL: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo" },
  { label: "xAI Grok", baseURL: "https://api.x.ai/v1", model: "grok-beta" },
  { label: "Perplexity", baseURL: "https://api.perplexity.ai", model: "llama-3.1-sonar-small-128k-online" },
  { label: "Fireworks", baseURL: "https://api.fireworks.ai/inference/v1", model: "accounts/fireworks/models/llama-v3p1-70b-instruct" },
  { label: "Cohere", baseURL: "https://api.cohere.ai/compatibility/v1", model: "command-r-plus" },
  { label: "OpenCode Zen", baseURL: "https://opencode.ai/zen/v1", model: "glm-5.1" },
  { label: "OpenCode Go", baseURL: "https://opencode.ai/zen/go/v1", model: "glm-5.1" },
  { label: "Ollama (محلي)", baseURL: "http://localhost:11434/v1", model: "llama3.1" },
  { label: "LM Studio (محلي)", baseURL: "http://localhost:1234/v1", model: "local-model" },
  { label: "LiteLLM", baseURL: "http://localhost:4000/v1", model: "gpt-4o-mini" },
  { label: "n8n / Flowise", baseURL: "https://your-agent-url/api/v1", model: "agent" },
];

// موديلات مشهورة كحل بديل إذا فشل الجلب (زر Free يعرض المجانية منها)
const POPULAR_MODELS: string[] = [
  "gpt-4o",
  "gpt-4o-mini",
  "gpt-4.1",
  "gpt-4.1-mini",
  "o1",
  "o1-mini",
  "openai/gpt-4o",
  "openai/gpt-4o-mini",
  "anthropic/claude-3.5-sonnet",
  "google/gemini-flash-1.5",
  "meta-llama/llama-3.1-8b-instruct",
  "mistralai/mistral-7b-instruct",
  "deepseek/deepseek-chat",
  "glm-5.1",
  "glm-5.2",
  "kimi-k2.7-code",
  "kimi-k2.6",
  "deepseek-v4-pro",
  "deepseek-v4-flash",
  "mimo-v2.5-pro",
];

const KNOWN_FREE_MODELS: string[] = [
  "openai/gpt-oss-20b:free",
  "openai/gpt-oss-120b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "meta-llama/llama-3.1-8b-instruct:free",
  "google/gemma-3-27b-it:free",
  "google/gemini-flash-1.5-8b",
  "mistralai/mistral-small-24b-instruct-2501:free",
  "mistralai/mistral-7b-instruct:free",
  "deepseek/deepseek-r1:free",
  "deepseek/deepseek-chat:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "microsoft/phi-3-mini-128k-instruct:free",
  "huggingfaceh4/zephyr-7b-beta:free",
  "deepseek-v4-flash-free",
  "mimo-v2.5-free",
  "qwen3.6-plus-free",
  "minimax-m3-free",
  "nemotron-3-ultra-free",
  "north-mini-code-free",
  "big-pickle",
  "beam-free",
  "llama3.1",
  "qwen2.5",
  "mistral",
  "phi3",
];

function isFreeModel(id: string): boolean {
  const s = id.toLowerCase();
  return s.includes(":free") || s.includes("free") || s.includes("gemini-flash-1.5-8b");
}

export default function SettingsModal({ open, initial, onClose, onSave }: Props) {
  const [form, setForm] = useState<AgentSettings>(initial);
  const [models, setModels] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState<boolean | null>(null);
  const [testMsg, setTestMsg] = useState("");
  const [showFreeOnly, setShowFreeOnly] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) {
      setForm(initial);
      setTestOk(null);
      setTestMsg("");
      setShowFreeOnly(false);
      setSearch("");
    }
  }, [open, initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const set =
    (k: keyof AgentSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const testConnection = async () => {
    setTesting(true);
    setTestOk(null);
    setTestMsg("");
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseURL: form.baseURL, apiKey: form.apiKey }),
      });
      const data = await res.json();
      if (data?.ok) {
        const list: string[] = Array.isArray(data.models) ? data.models : [];
        setModels(list);
        setTestOk(true);
        setTestMsg(`تم الربط بنجاح ✅ — وجدنا ${data.count ?? list.length} موديل`);
        // لو الموديل الحالي غير موجود ضمن القائمة، اقترح الأول
        if (list.length > 0 && !list.includes(form.model)) {
          setForm((f) => ({ ...f, model: list.includes(f.model) ? f.model : list[0] }));
        }
      } else {
        setModels([]);
        setTestOk(false);
        setTestMsg(data?.error || "فشل الربط — تحقق من Base URL والـ API Key");
      }
    } catch (err) {
      setModels([]);
      setTestOk(false);
      setTestMsg(err instanceof Error ? `خطأ شبكة: ${err.message}` : "خطأ غير معروف");
    } finally {
      setTesting(false);
    }
  };

  const showFree = () => {
    // زر Free: يعرض الموديلات المجانية فقط
    setShowFreeOnly(true);
    const pool = models.length > 0 ? models : POPULAR_MODELS.concat(KNOWN_FREE_MODELS);
    const free = pool.filter(isFreeModel);
    const finalList = free.length > 0 ? free : KNOWN_FREE_MODELS;
    // لو لا يوجد جلب بعد، اعرض القائمة المجانية المعروفة فوراً
    if (models.length === 0) setModels(Array.from(new Set(POPULAR_MODELS.concat(KNOWN_FREE_MODELS))));
    setSearch("");
    if (finalList.length > 0) {
      setForm((f) => ({ ...f, model: finalList[0] }));
    }
  };

  const visibleModels = useMemo(() => {
    let pool = models.length > 0 ? models : POPULAR_MODELS;
    if (showFreeOnly) {
      const free = pool.filter(isFreeModel);
      pool = free.length > 0 ? free : KNOWN_FREE_MODELS;
    }
    const q = search.trim().toLowerCase();
    if (q) pool = pool.filter((m) => m.toLowerCase().includes(q));
    return pool.slice(0, 200);
  }, [models, showFreeOnly, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#2f2f2f] shadow-2xl border border-zinc-200 dark:border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-white/10">
          <div className="flex items-center gap-2 font-semibold">
            <SlidersHorizontal size={18} />
            إعدادات الربط (API & Agents)
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">إعدادات جاهزة:</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setForm((f) => ({ ...f, baseURL: p.baseURL, model: p.model }))}
                  className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <Link2 size={15} className="text-zinc-500" /> Base URL
            </span>
            <input
              value={form.baseURL}
              onChange={set("baseURL")}
              placeholder="https://api.openai.com/v1"
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-zinc-500 mt-1 block">
              ضع هنا رابط أي وكيل متوافق مع OpenAI: OpenRouter / Ollama / n8n / Flowise / LiteLLM
            </span>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <KeyRound size={15} className="text-zinc-500" /> API Key (التوكن)
            </span>
            <input
              type="password"
              value={form.apiKey}
              onChange={set("apiKey")}
              placeholder="sk-..."
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-zinc-500 mt-1 block">
              يُحفظ في متصفحك فقط (LocalStorage) ويُرسل عبر الـ Backend إلى المزود.
            </span>
          </label>

          {/* اختبار الربط + زر Free */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={testConnection}
              disabled={testing || !form.baseURL.trim()}
              className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white transition disabled:opacity-50"
            >
              {testing ? <Loader2 size={15} className="animate-spin" /> : <PlugZap size={15} />}
              {testing ? "جاري الاختبار..." : "اختبار الربط وجلب الموديلات"}
            </button>
            <button
              onClick={showFree}
              title="عرض الموديلات المجانية فقط"
              className={`flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl border transition ${
                showFreeOnly
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
              }`}
            >
              <Gift size={15} />
              Free — الموديلات المجانية
            </button>
            {showFreeOnly && (
              <button
                onClick={() => setShowFreeOnly(false)}
                className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10"
              >
                <RefreshCw size={13} />
                عرض الكل
              </button>
            )}
          </div>

          {testOk !== null && (
            <div
              className={`flex items-start gap-2 text-[13px] rounded-xl px-3 py-2.5 border ${
                testOk
                  ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300"
              }`}
            >
              {testOk ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
              <span className="leading-5">{testMsg}</span>
            </div>
          )}

          {/* قائمة الموديلات */}
          <div className="rounded-xl border border-zinc-200 dark:border-white/10 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2.5 bg-zinc-50 dark:bg-white/5 border-b border-zinc-200 dark:border-white/10">
              <Bot size={15} className="text-zinc-500 shrink-0" />
              <span className="text-sm font-medium">
                {showFreeOnly ? "الموديلات المجانية" : "كل الموديلات المتاحة"}
                <span className="text-zinc-500 font-normal"> ({visibleModels.length})</span>
              </span>
            </div>
            <div className="p-3 space-y-2" dir="ltr">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث عن موديل..."
                  className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent pl-9 pr-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1" dir="ltr">
                {visibleModels.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-4" dir="rtl">
                    لا توجد موديلات مطابقة — اضغط &quot;اختبار الربط&quot; لجلب القائمة من المزود.
                  </p>
                ) : (
                  visibleModels.map((m) => (
                    <button
                      key={m}
                      onClick={() => setForm((f) => ({ ...f, model: m }))}
                      className={`w-full text-left text-[13px] font-mono px-3 py-1.5 rounded-lg truncate transition ${
                        form.model === m
                          ? "bg-emerald-600 text-white"
                          : "hover:bg-zinc-100 dark:hover:bg-white/10"
                      }`}
                      title={m}
                    >
                      {isFreeModel(m) ? "🎁 " : ""}
                      {m}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <Bot size={15} className="text-zinc-500" /> Model Name (الموديل المختار)
            </span>
            <input
              value={form.model}
              onChange={set("model")}
              placeholder="gpt-4o-mini"
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-zinc-500 mt-1 block">
              اختر من القائمة أعلاه أو اكتبه يدوياً.
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-medium mb-1.5 block">System Prompt (شخصية الوكيل)</span>
            <textarea
              value={form.systemPrompt}
              onChange={set("systemPrompt")}
              rows={3}
              placeholder="You are a helpful AI assistant..."
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
            />
          </label>
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-zinc-200 dark:border-white/10">
          <button
            onClick={() => {
              onSave(form);
              onClose();
            }}
            className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 transition"
          >
            حفظ الإعدادات
          </button>
          <button
            onClick={onClose}
            className="px-5 rounded-xl border border-zinc-300 dark:border-white/15 text-sm hover:bg-zinc-100 dark:hover:bg-white/10 transition"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
