"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X, KeyRound, Link2, Bot, SlidersHorizontal, PlugZap, CheckCircle2, XCircle, Loader2, Gift, Search, ListFilter, Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
import { AgentSettings, SYSTEM_TEMPLATES } from "@/lib/types";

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

type Tab = "provider" | "model" | "appearance" | "advanced";

const TABS: { id: Tab; label: string }[] = [
  { id: "provider", label: "المزود" },
  { id: "model", label: "النموذج" },
  { id: "appearance", label: "المظهر" },
  { id: "advanced", label: "متقدم" },
];

function isFreeModel(id: string): boolean {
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

export default function SettingsModal({ open, initial, onClose, onSave }: Props) {
  const [form, setForm] = useState<AgentSettings>(initial);
  const [tab, setTab] = useState<Tab>("provider");
  const [models, setModels] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState<boolean | null>(null);
  const [testMsg, setTestMsg] = useState("");
  const [showFreeOnly, setShowFreeOnly] = useState(false);
  const [search, setSearch] = useState("");
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (open) {
      setForm(initial);
      setTab("provider");
      setModels([]);
      setTestOk(null);
      setTestMsg("");
      setShowFreeOnly(false);
      setSearch("");
    }
  }, [open, initial]);

  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const els = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
        if (els.length === 0) return;
        const first = els[0];
        const last = els[els.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("button, input")?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open, onClose]);

  const handleBaseURLChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, baseURL: e.target.value }));
    setModels([]);
    setTestOk(null);
    setTestMsg("");
    setShowFreeOnly(false);
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, apiKey: e.target.value }));
    setTestOk(null);
    setTestMsg("");
  };

  const set =
    (k: keyof AgentSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const testConnection = async () => {
    setTesting(true);
    setTestOk(null);
    setTestMsg("");
    setShowFreeOnly(false);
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
        setTestMsg(`تم الربط بنجاح — هذا المزود يعرض ${data.count ?? list.length} موديل`);
        setTab("model");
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

  const visibleModels = useMemo(() => {
    let pool = models;
    if (showFreeOnly) pool = pool.filter(isFreeModel);
    const q = search.trim().toLowerCase();
    if (q) pool = pool.filter((m) => m.toLowerCase().includes(q));
    return pool.slice(0, 300);
  }, [models, showFreeOnly, search]);

  const freeCount = useMemo(() => models.filter(isFreeModel).length, [models]);

  if (!open) return null;

  const norm = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();
  const activePreset = PRESETS.find((p) => norm(p.baseURL) === norm(form.baseURL))?.label;
  const modelNotInList = models.length > 0 && form.model.trim() !== "" && !models.includes(form.model.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="الإعدادات"
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#2f2f2f] shadow-2xl border border-zinc-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2 font-semibold text-[15px]">
            <SlidersHorizontal size={18} />
            الإعدادات
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex gap-1 px-5 pt-3 shrink-0" role="tablist" aria-label="أقسام الإعدادات">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`text-[13px] font-semibold px-3.5 py-2 rounded-lg transition ${
                tab === t.id
                  ? "bg-emerald-600 text-white"
                  : "hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="px-5 py-4 space-y-5 overflow-y-auto">
          {tab === "provider" && (
            <>
              <section>
                <p className="text-[13px] font-semibold mb-2">اختر المزود</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-0.5">
                  {PRESETS.map((p) => {
                    const active = activePreset === p.label;
                    return (
                      <button
                        key={p.label}
                        onClick={() => {
                          setForm((f) => ({ ...f, baseURL: p.baseURL, model: p.model }));
                          setModels([]);
                          setTestOk(null);
                          setTestMsg("");
                          setShowFreeOnly(false);
                        }}
                        className={`text-xs px-2.5 py-2 rounded-xl border transition truncate ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-600 font-semibold"
                            : "border-zinc-300 dark:border-white/15 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        }`}
                        title={p.baseURL}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <p className="text-[13px] font-semibold">بيانات الربط</p>
                <label className="block">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium mb-1.5">
                    <Link2 size={14} className="text-zinc-500 dark:text-zinc-400" /> Base URL
                  </span>
                  <input
                    value={form.baseURL}
                    onChange={handleBaseURLChange}
                    placeholder="https://api.openai.com/v1"
                    dir="ltr"
                    className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>
                <label className="block">
                  <span className="flex items-center gap-1.5 text-[13px] font-medium mb-1.5">
                    <KeyRound size={14} className="text-zinc-500 dark:text-zinc-400" /> API Key
                  </span>
                  <input
                    type="password"
                    value={form.apiKey}
                    onChange={handleApiKeyChange}
                    placeholder="sk-..."
                    dir="ltr"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 block">
                    يُحفظ في متصفحك فقط ويُرسل عبر الـ Backend إلى المزود — لا يظهر في اللوجات.
                  </span>
                </label>
                <button
                  onClick={testConnection}
                  disabled={testing || !form.baseURL.trim()}
                  className="w-full flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white transition disabled:opacity-50"
                >
                  {testing ? <Loader2 size={15} className="animate-spin" /> : <PlugZap size={15} />}
                  {testing ? "جاري اختبار الربط الحقيقي..." : "اختبار الربط وجلب الموديلات"}
                </button>
                {testOk !== null && (
                  <div
                    role={testOk ? "status" : "alert"}
                    className={`flex items-start gap-2 text-[13px] rounded-xl px-3 py-2.5 border ${
                      testOk
                        ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                        : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300"
                    }`}
                  >
                    {testOk ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
                    <span className="leading-5 break-words">{testMsg}</span>
                  </div>
                )}
              </section>
            </>
          )}

          {tab === "model" && (
            <>
              <section className="rounded-xl border border-zinc-200 dark:border-white/10 overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-zinc-50 dark:bg-white/5 border-b border-zinc-200 dark:border-white/10">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <Bot size={15} className="text-zinc-500 dark:text-zinc-400" />
                    موديلات هذا المزود
                    {models.length > 0 && <span className="text-zinc-500 dark:text-zinc-400 font-normal">({visibleModels.length} / {models.length})</span>}
                  </span>
                  {models.length > 0 && (
                    <button
                      onClick={() => setShowFreeOnly((v) => !v)}
                      className={`flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border transition shrink-0 ${
                        showFreeOnly
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                      }`}
                    >
                      <Gift size={13} />
                      Free{freeCount > 0 ? ` (${freeCount})` : ""}
                    </button>
                  )}
                </div>
                <div className="p-3 space-y-2" dir="ltr">
                  <div className="relative">
                    <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={showFreeOnly ? "ابحث في المجانية..." : "ابحث في موديلات هذا المزود..."}
                      aria-label="بحث في الموديلات"
                      dir="rtl"
                      className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent pr-9 pl-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1">
                    {models.length === 0 ? (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center py-6 leading-5" dir="rtl">
                        {testing ? "جاري الجلب من المزود..." : "لا توجد قائمة بعد — ارجع لتبويب المزود واضغط اختبار الربط."}
                      </p>
                    ) : visibleModels.length === 0 ? (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center py-6 leading-5 flex flex-col items-center gap-2" dir="rtl">
                        <ListFilter size={18} className="text-zinc-400" />
                        {showFreeOnly
                          ? "هذا المزود لا يعرض موديلات مجانية — أطفئ فلتر Free لعرض الكل."
                          : "لا توجد موديلات مطابقة لبحثك."}
                      </p>
                    ) : (
                      visibleModels.map((m) => (
                        <button
                          key={m}
                          onClick={() => setForm((f) => ({ ...f, model: m }))}
                          className={`w-full text-left text-[13px] font-mono px-3 py-2 rounded-lg truncate transition flex items-center gap-2 ${
                            form.model === m
                              ? "bg-emerald-600 text-white"
                              : "hover:bg-zinc-100 dark:hover:bg-white/10"
                          }`}
                          title={m}
                        >
                          {isFreeModel(m) && <span className="shrink-0">🎁</span>}
                          <span className="truncate">{m}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <p className="text-[13px] font-semibold">الموديل المختار</p>
                <label className="block">
                  <input
                    value={form.model}
                    onChange={set("model")}
                    placeholder="اختر من القائمة أعلاه أو اكتب اسم الموديل"
                    dir="ltr"
                    list="provider-models-list"
                    autoComplete="off"
                    aria-label="الموديل المختار"
                    className="w-full rounded-xl border border-emerald-500/50 dark:border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-500/5 px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <datalist id="provider-models-list">
                    {models.slice(0, 500).map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </label>
                {modelNotInList && (
                  <p className="text-xs leading-5 rounded-lg px-3 py-2 border bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300" role="alert">
                    تنبيه: هذا الموديل غير موجود في قائمة المزود ({models.length} موديل). قد يفشل الرد بخطأ 404 — اختر اسماً من القائمة أعلاه.
                  </p>
                )}
              </section>
            </>
          )}

          {tab === "appearance" && (
            <section className="space-y-3">
              <p className="text-[13px] font-semibold">المظهر</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "light", label: "نهاري", Icon: Sun },
                  { id: "dark", label: "ليلي", Icon: Moon },
                  { id: "system", label: "تلقائي", Icon: Monitor },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    onClick={() => setTheme(id)}
                    aria-pressed={theme === id}
                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border transition text-[13px] font-semibold ${
                      theme === id
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "border-zinc-300 dark:border-white/15 hover:border-emerald-500"
                    }`}
                  >
                    <Icon size={17} />
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] leading-5 text-zinc-600 dark:text-zinc-400">
                الوضع التلقائي يتبع إعدادات نظام التشغيل. الاختصارات: Ctrl+K للبحث في المحادثات، Ctrl+Shift+O لمحادثة جديدة.
              </p>
            </section>
          )}

          {tab === "advanced" && (
            <section className="space-y-4">
              <div>
                <p className="text-[13px] font-semibold mb-2">قوالب System Prompt</p>
                <div className="flex flex-wrap gap-2">
                  {SYSTEM_TEMPLATES.map((t) => (
                    <button
                      key={t.label}
                      onClick={() => setForm((f) => ({ ...f, systemPrompt: t.prompt }))}
                      className={`text-xs px-3 py-1.5 rounded-full border transition ${
                        form.systemPrompt === t.prompt
                          ? "bg-emerald-600 text-white border-emerald-600 font-semibold"
                          : "border-zinc-300 dark:border-white/15 hover:border-emerald-500"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="text-[13px] font-medium mb-1.5 block">System Prompt</span>
                <textarea
                  value={form.systemPrompt}
                  onChange={set("systemPrompt")}
                  rows={4}
                  dir="rtl"
                  className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
                />
              </label>
              <label className="block">
                <span className="text-[13px] font-medium mb-1.5 flex justify-between">
                  <span>Temperature</span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">{Number(form.temperature ?? 0.7).toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={Number(form.temperature ?? 0.7)}
                  onChange={(e) => setForm((f) => ({ ...f, temperature: Number(e.target.value) }))}
                  aria-label="درجة الإبداع"
                  className="w-full accent-emerald-600"
                  dir="ltr"
                />
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">0 = دقيق وحرفي، 2 = إبداعي ومتنوع.</span>
              </label>
              <label className="block">
                <span className="text-[13px] font-medium mb-1.5 block">Max Tokens</span>
                <input
                  type="number"
                  min={1}
                  max={16000}
                  step={100}
                  value={Number(form.maxTokens ?? 2000)}
                  onChange={(e) => setForm((f) => ({ ...f, maxTokens: Number(e.target.value) || 2000 }))}
                  dir="ltr"
                  aria-label="الحد الأقصى للرموز"
                  className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </label>
            </section>
          )}
        </div>

        <div className="flex gap-2 px-5 py-3.5 border-t border-zinc-200 dark:border-white/10 shrink-0 bg-white dark:bg-[#2f2f2f]">
          <button
            onClick={() => {
              onSave(form);
              onClose();
            }}
            disabled={!form.model.trim()}
            className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 transition disabled:opacity-40"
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
