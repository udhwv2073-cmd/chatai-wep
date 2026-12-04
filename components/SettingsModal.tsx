"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  KeyRound,
  Link2,
  SlidersHorizontal,
  PlugZap,
  CheckCircle2,
  XCircle,
  Loader2,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { useTheme } from "next-themes";
import ModelPicker from "./ModelPicker";
import { AgentSettings, ProviderConfig, SYSTEM_TEMPLATES } from "@/lib/types";
import { CUSTOM_PROVIDER_ID, getPreset, isFreeModel, PRESETS, providerLabel } from "@/lib/providers";

export type SettingsTab = "providers" | "appearance" | "advanced";

interface Props {
  open: boolean;
  initial: AgentSettings;
  /** التبويب الذي يُفتح عليه المودال — يُستخدم من زر اختيار الموديل */
  initialTab?: SettingsTab;
  onClose: () => void;
  onSave: (s: AgentSettings) => void;
}

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "providers", label: "المزودون" },
  { id: "appearance", label: "المظهر" },
  { id: "advanced", label: "متقدم" },
];

const EMPTY_CFG: ProviderConfig = { apiKey: "", baseURL: "", status: "untested", models: [] };

function StatusBadge({ status }: { status: ProviderConfig["status"] }) {
  if (status === "connected") {
    return (
      <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
        ✓ متصل
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-300">
        ⚠ خطأ
      </span>
    );
  }
  return (
    <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-400">
      غير مضاف
    </span>
  );
}

export default function SettingsModal({ open, initial, initialTab, onClose, onSave }: Props) {
  const [form, setForm] = useState<AgentSettings>(initial);
  const [tab, setTab] = useState<SettingsTab>(initialTab ?? "providers");
  // بيانات مؤقتة لكل مزود (المفتاح/الرابط) — لا تُحفظ إلا بعد نجاح الاختبار
  const [drafts, setDrafts] = useState<Record<string, { apiKey?: string; baseURL?: string }>>({});
  const [cardMsg, setCardMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [showKey, setShowKey] = useState<Record<string, boolean>>({});
  const { theme, setTheme } = useTheme();

  const initialRef = useRef(initial);
  initialRef.current = initial;
  const initialTabRef = useRef(initialTab);
  initialTabRef.current = initialTab;

  // يُعاد الضبط عند كل فتح فقط — لا عند تغيّر `initial` بسبب حفظ داخلي
  useEffect(() => {
    if (!open) return;
    setForm(initialRef.current);
    setTab(initialTabRef.current ?? "providers");
    setDrafts({});
    setCardMsg({});
    setConfirmId(null);
    setOpenId(null);
  }, [open]);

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

  const cfgOf = (id: string): ProviderConfig => form.providers[id] ?? EMPTY_CFG;

  /** يحفظ الإعدادات فوراً (المزودون لا ينتظرون زر الحفظ) */
  const persist = (next: AgentSettings) => {
    setForm(next);
    onSave(next);
  };

  const runTest = async (id: string) => {
    const preset = getPreset(id);
    const cfg = cfgOf(id);
    const d = drafts[id] ?? {};
    const apiKey = (d.apiKey ?? cfg.apiKey ?? "").trim();
    const baseURL = (id === CUSTOM_PROVIDER_ID ? d.baseURL ?? cfg.baseURL : preset?.baseURL ?? cfg.baseURL ?? "").trim();

    if (!baseURL) {
      setCardMsg((m) => ({ ...m, [id]: { ok: false, text: "أدخل Base URL أولاً لهذا المزود." } }));
      return;
    }
    const keyRequired = preset ? preset.needsKey && !preset.local && id !== CUSTOM_PROVIDER_ID : false;
    if (keyRequired && !apiKey) {
      setCardMsg((m) => ({ ...m, [id]: { ok: false, text: "أدخل مفتاح API أولاً قبل الاختبار." } }));
      return;
    }

    setBusyId(id);
    setCardMsg((m) => ({ ...m, [id]: { ok: true, text: "" } }));
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseURL, apiKey }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        models?: string[];
        count?: number;
        error?: string;
        pricing?: Record<string, { prompt: number; completion: number }>;
      };
      const list = Array.isArray(data?.models) ? data.models : [];

      if (data?.ok) {
        const prevActive = form.activeProviderId;
        const activeUsable = form.providers[prevActive]?.status === "connected";
        let nextActive = prevActive;
        let nextModel = form.model;

        if (!activeUsable) {
          nextActive = id;
          const preferred = preset?.defaultModel ?? "";
          nextModel = list.includes(preferred)
            ? preferred
            : list.find(isFreeModel) ?? list[0] ?? preferred ?? form.model;
        }

        const next: AgentSettings = {
          ...form,
          activeProviderId: nextActive,
          model: nextModel,
          providers: {
            ...form.providers,
            [id]: {
              apiKey,
              baseURL,
              status: "connected",
              models: list,
              modelsFetchedAt: Date.now(),
              ...(data.pricing && Object.keys(data.pricing).length ? { pricing: data.pricing } : {}),
            },
          },
        };
        persist(next);
        setDrafts((dCur) => {
          const cp = { ...dCur };
          delete cp[id];
          return cp;
        });
        setCardMsg((m) => ({
          ...m,
          [id]: { ok: true, text: `✓ تم الاتصال وحفظ المفتاح — ${data.count ?? list.length} موديل متاح` },
        }));
      } else {
        const text = data?.error || "فشل الاتصال — تحقق من المفتاح والرابط.";
        const next: AgentSettings = {
          ...form,
          providers: {
            ...form.providers,
            [id]: {
              ...cfg,
              // المفتاح لا يُحفظ عند الفشل — يبقى في الحقل فقط
              apiKey: cfg.apiKey,
              baseURL,
              status: "error",
              lastError: text,
              models: cfg.models,
            },
          },
        };
        persist(next);
        setCardMsg((m) => ({ ...m, [id]: { ok: false, text } }));
      }
    } catch (err) {
      const text = err instanceof Error ? `خطأ شبكة: ${err.message}` : "خطأ غير معروف";
      persist({
        ...form,
        providers: { ...form.providers, [id]: { ...cfg, baseURL, status: "error", lastError: text } },
      });
      setCardMsg((m) => ({ ...m, [id]: { ok: false, text } }));
    } finally {
      setBusyId(null);
    }
  };

  const refreshModels = async (id: string) => {
    const cfg = cfgOf(id);
    setBusyId(id);
    setCardMsg((m) => ({ ...m, [id]: { ok: true, text: "" } }));
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseURL: cfg.baseURL, apiKey: cfg.apiKey }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        models?: string[];
        count?: number;
        error?: string;
        pricing?: Record<string, { prompt: number; completion: number }>;
      };
      const list = Array.isArray(data?.models) ? data.models : [];
      if (data?.ok) {
        persist({
          ...form,
          providers: {
            ...form.providers,
            [id]: {
              ...cfg,
              status: "connected",
              models: list,
              modelsFetchedAt: Date.now(),
              lastError: undefined,
              ...(data.pricing && Object.keys(data.pricing).length ? { pricing: data.pricing } : { pricing: undefined }),
            },
          },
        });
        setCardMsg((m) => ({ ...m, [id]: { ok: true, text: `تم التحديث — ${data.count ?? list.length} موديل متاح` } }));
      } else {
        const text = data?.error || "تعذر تحديث القائمة.";
        persist({
          ...form,
          providers: {
            ...form.providers,
            [id]: { ...cfg, status: "error", lastError: text, models: [] },
          },
        });
        setCardMsg((m) => ({ ...m, [id]: { ok: false, text } }));
      }
    } catch (err) {
      const text = err instanceof Error ? `خطأ شبكة: ${err.message}` : "خطأ غير معروف";
      setCardMsg((m) => ({ ...m, [id]: { ok: false, text } }));
    } finally {
      setBusyId(null);
    }
  };

  const removeKey = (id: string) => {
    const preset = getPreset(id);
    const cfg = cfgOf(id);
    const providers: Record<string, ProviderConfig> = {
      ...form.providers,
      [id]: {
        apiKey: "",
        baseURL: cfg.baseURL || preset?.baseURL || "",
        status: "untested",
        models: [],
      },
    };
    let nextActive = form.activeProviderId;
    let nextModel = form.model;
    if (nextActive === id) {
      const other = Object.entries(providers).find(([pid, c]) => pid !== id && c.status === "connected");
      if (other) {
        nextActive = other[0];
        nextModel = other[1].models.includes(form.model)
          ? form.model
          : other[1].models[0] ?? getPreset(other[0])?.defaultModel ?? form.model;
      }
    }
    setConfirmId(null);
    setDrafts((d) => {
      const cp = { ...d };
      delete cp[id];
      return cp;
    });
    setCardMsg((m) => {
      const cp = { ...m };
      delete cp[id];
      return cp;
    });
    persist({ ...form, activeProviderId: nextActive, model: nextModel, providers });
  };

  // المتصلون أولاً، ثم الباقي بترتيب القائمة
  const orderedPresets = useMemo(() => {
    const rank = (id: string) => (form.providers[id]?.status === "connected" ? 0 : 1);
    return [...PRESETS].sort((a, b) => rank(a.id) - rank(b.id));
  }, [form.providers]);

  if (!open) return null;

  const set =
    (k: "systemPrompt") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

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
        className="w-full max-w-xl h-[min(92vh,640px)] rounded-2xl bg-white dark:bg-[#2f2f2f] shadow-2xl border border-zinc-200 dark:border-white/10 overflow-hidden flex flex-col"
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

        <div className="flex-1 min-h-0 px-5 py-4 overflow-y-auto">
          {tab === "providers" && (
            <div className="space-y-2.5">
              <p className="text-[12px] leading-5 text-zinc-600 dark:text-zinc-400">
                لكل مزود مفتاحه الخاص. اختبار الاتصال يجلب الموديلات الفعلية ويحفظ المفتاح فوراً — بدون زر حفظ.
              </p>

              {orderedPresets.map((p) => {
                const cfg = form.providers[p.id];
                const status: ProviderConfig["status"] = cfg?.status ?? "untested";
                const isOpen = openId === p.id;
                const busy = busyId === p.id;
                const msg = cardMsg[p.id];
                const effectiveBaseURL = p.id === CUSTOM_PROVIDER_ID ? drafts[p.id]?.baseURL ?? cfg?.baseURL ?? "" : p.baseURL;
                const keyValue = drafts[p.id]?.apiKey ?? cfg?.apiKey ?? "";
                const isActive = form.activeProviderId === p.id && status === "connected";

                return (
                  <section
                    key={p.id}
                    className={`rounded-xl border overflow-hidden ${
                      isOpen
                        ? "border-emerald-500/60"
                        : "border-zinc-200 dark:border-white/10"
                    }`}
                  >
                    <button
                      onClick={() => {
                        setOpenId(isOpen ? null : p.id);
                        setConfirmId(null);
                      }}
                      aria-expanded={isOpen}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-start hover:bg-zinc-50 dark:hover:bg-white/5"
                    >
                      <ChevronDown
                        size={15}
                        className={`shrink-0 text-zinc-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                      <span className="text-[13px] font-semibold truncate flex-1">
                        {p.label}
                        {isActive && <span className="text-[11px] font-normal text-emerald-600 dark:text-emerald-400"> · النشط</span>}
                      </span>
                      <StatusBadge status={status} />
                    </button>

                    {isOpen && (
                      <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-zinc-200 dark:border-white/10">
                        {!p.needsKey || p.local ? (
                          <p className="text-[12px] leading-5 text-zinc-600 dark:text-zinc-400">
                            {p.id === "ollama"
                              ? "تأكد أن Ollama يعمل على جهازك (ollama serve) وأن الموديل محمّل."
                              : "لا يحتاج مفتاحاً — تأكد أن الخدمة تعمل محلياً على جهازك."}
                          </p>
                        ) : (
                          <label className="block">
                            <span className="flex items-center justify-between gap-2 text-[12px] font-medium mb-1.5">
                              <span className="flex items-center gap-1.5">
                                <KeyRound size={13} className="text-zinc-500 dark:text-zinc-400" /> API Key
                              </span>
                              {p.keyUrl && (
                                <a
                                  href={p.keyUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline"
                                >
                                  احصل على مفتاح <ExternalLink size={11} />
                                </a>
                              )}
                            </span>
                            <div className="relative">
                              <input
                                type={showKey[p.id] ? "text" : "password"}
                                name={`provider-${p.id}-apikey`}
                                value={keyValue}
                                onChange={(e) =>
                                  setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], apiKey: e.target.value } }))
                                }
                                placeholder="sk-..."
                                dir="ltr"
                                autoComplete="new-password"
                                spellCheck={false}
                                aria-label={`مفتاح ${p.label}`}
                                className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2 pe-9 text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowKey((s) => ({ ...s, [p.id]: !s[p.id] }))}
                                aria-label={showKey[p.id] ? "إخفاء المفتاح" : "إظهار المفتاح"}
                                className="absolute left-1 top-1/2 -translate-y-1/2 p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
                              >
                                {showKey[p.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            </div>
                          </label>
                        )}

                        {p.id === CUSTOM_PROVIDER_ID && (
                          <label className="block">
                            <span className="flex items-center gap-1.5 text-[12px] font-medium mb-1.5">
                              <Link2 size={13} className="text-zinc-500 dark:text-zinc-400" /> Base URL
                            </span>
                            <input
                              name="provider-custom-baseurl"
                              value={effectiveBaseURL}
                              onChange={(e) =>
                                setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], baseURL: e.target.value } }))
                              }
                              placeholder="https://your-agent-url/api/v1"
                              dir="ltr"
                              autoComplete="off"
                              aria-label="رابط المزود المخصص"
                              className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2 text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </label>
                        )}

                        {p.local && (
                          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400" dir="ltr">
                            {p.baseURL}
                          </p>
                        )}

                        <button
                          onClick={() => void runTest(p.id)}
                          disabled={busy}
                          className="w-full flex items-center justify-center gap-1.5 text-[13px] font-semibold px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-60"
                        >
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <PlugZap size={14} />}
                          {busy ? "جاري اختبار الاتصال..." : "اختبار الاتصال وحفظ"}
                        </button>

                        {msg && msg.text && (
                          <div
                            role={msg.ok ? "status" : "alert"}
                            className={`flex items-start gap-1.5 text-[12px] rounded-lg px-2.5 py-2 border leading-5 ${
                              msg.ok
                                ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                                : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {msg.ok ? (
                              <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                            ) : (
                              <XCircle size={14} className="mt-0.5 shrink-0" />
                            )}
                            <span className="break-words">{msg.text}</span>
                          </div>
                        )}

                        {status === "connected" && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {cfg?.models.length ?? 0} موديل محفوظ
                            </span>
                            <button
                              onClick={() => void refreshModels(p.id)}
                              disabled={busy}
                              className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-50"
                            >
                              <RefreshCw size={11} /> تحديث قائمة الموديلات
                            </button>
                            {confirmId === p.id ? (
                              <span className="inline-flex items-center gap-1.5 text-[11px]">
                                <span className="text-red-600 dark:text-red-400">إزالة المفتاح؟</span>
                                <button
                                  onClick={() => removeKey(p.id)}
                                  className="px-2 py-1 rounded-full bg-red-600 text-white font-semibold"
                                >
                                  تأكيد
                                </button>
                                <button
                                  onClick={() => setConfirmId(null)}
                                  className="px-2 py-1 rounded-full border border-zinc-300 dark:border-white/15"
                                >
                                  إلغاء
                                </button>
                              </span>
                            ) : (
                              <button
                                onClick={() => setConfirmId(p.id)}
                                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                              >
                                <Trash2 size={11} /> إزالة المفتاح
                              </button>
                            )}
                          </div>
                        )}

                        <p className="text-[10.5px] leading-4 text-zinc-500 dark:text-zinc-400">
                          المفتاح يُحفظ في متصفحك فقط ويُرسل عبر الـ Backend إلى {providerLabel(p.id)} — لا يظهر في اللوجات.
                        </p>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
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
              <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3 space-y-2">
                <p className="text-[13px] font-semibold">السلسلة الاحتياطية التلقائية</p>
                <p className="text-[11px] leading-5 text-zinc-600 dark:text-zinc-400">عند 429 أو 402 أو 408 أو 5xx أو خطأ شبكة قبل بدء البث، يعاد نفس الطلب بالموديل التالي. لا إعادة على 400/401/404 ولا بعد بدء البث.</p>
                {(form.fallbackChain ?? []).length === 0 && (
                  <p className="text-[12px] text-zinc-500">لا توجد بدائل.</p>
                )}
                {(form.fallbackChain ?? []).map((e, i) => (
                  <div key={e.providerId + "::" + e.model + "::" + i} className="flex items-center gap-2">
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500" dir="ltr">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <ModelPicker settings={form} providerId={e.providerId} model={e.model} onAddProvider={() => setTab("providers")} onSettingsChange={(n) => persist(n)} onSelect={(pid, m) => { const c = [...(form.fallbackChain ?? [])]; c[i] = { providerId: pid, model: m }; persist({ ...form, fallbackChain: c }); }} />
                    </div>
                    <button onClick={() => persist({ ...form, fallbackChain: (form.fallbackChain ?? []).filter((_, j) => j !== i) })} aria-label="إزالة البديل" className="shrink-0 p-2 rounded-lg border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10" title="إزالة">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                {(form.fallbackChain ?? []).length < 4 && (
                  <div className="pt-1">
                    <p className="text-[11px] text-zinc-500 mb-1.5">إضافة بديل بالترتيب:</p>
                    <ModelPicker settings={form} providerId={form.activeProviderId} model={form.model} onAddProvider={() => setTab("providers")} onSettingsChange={(n) => persist(n)} onSelect={(pid, m) => { const cur = form.fallbackChain ?? []; if (cur.length >= 4) return; if (cur.some((x) => x.providerId === pid && x.model === m)) return; persist({ ...form, fallbackChain: [...cur, { providerId: pid, model: m }] }); }} />
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold">اختيار الموديل تلقائيا (سريع/قوي)</span>
                  <button role="switch" aria-checked={!!form.autoRouter?.enabled} aria-label="تفعيل اختيار الموديل تلقائيا" onClick={() => persist({ ...form, autoRouter: { fast: form.autoRouter?.fast ?? { providerId: form.activeProviderId, model: form.model }, strong: form.autoRouter?.strong ?? { providerId: form.activeProviderId, model: form.model }, enabled: !form.autoRouter?.enabled } })} className={"relative w-10 h-6 rounded-full transition " + (form.autoRouter?.enabled ? "bg-emerald-600" : "bg-zinc-300 dark:bg-white/20")}>
                    <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow" style={form.autoRouter?.enabled ? { insetInlineEnd: 2 } : { insetInlineStart: 2 }} />
                  </button>
                </div>
                <p className="text-[11px] leading-5 text-zinc-600 dark:text-zinc-400">تصنيف محلي: كود أو +600 حرف أو مرفقات أو كلمات (حلل، قارن، خطة) يعني سؤالا قويا.</p>
                {form.autoRouter?.enabled && (
                  <div className="space-y-2">
                    <div>
                      <p className="text-[12px] font-medium mb-1">السريع / المجاني</p>
                      <ModelPicker settings={form} providerId={form.autoRouter?.fast?.providerId ?? form.activeProviderId} model={form.autoRouter?.fast?.model ?? form.model} onAddProvider={() => setTab("providers")} onSettingsChange={(n) => persist(n)} onSelect={(pid, m) => persist({ ...form, autoRouter: { enabled: true, fast: { providerId: pid, model: m }, strong: form.autoRouter?.strong ?? { providerId: pid, model: m } } })} />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium mb-1">القوي</p>
                      <ModelPicker settings={form} providerId={form.autoRouter?.strong?.providerId ?? form.activeProviderId} model={form.autoRouter?.strong?.model ?? form.model} onAddProvider={() => setTab("providers")} onSettingsChange={(n) => persist(n)} onSelect={(pid, m) => persist({ ...form, autoRouter: { enabled: true, fast: form.autoRouter?.fast ?? { providerId: pid, model: m }, strong: { providerId: pid, model: m } } })} />
                    </div>
                  </div>
                )}
              </div>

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
          {tab === "providers" ? (
            <button
              onClick={onClose}
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 transition"
            >
              تم
            </button>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
