"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Gift, Plus, RefreshCw, Search } from "lucide-react";
import type { AgentSettings } from "@/lib/types";
import { connectedProviderIds, isFreeModel, providerLabel, shortModelName } from "@/lib/providers";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RESULTS = 200;

interface Props {
  settings: AgentSettings;
  /** المزود والموديل المعروضان حالياً (قد يختلفان عن النشط في أعمدة المقارنة) */
  providerId: string;
  model: string;
  onSelect: (providerId: string, model: string) => void;
  /** «+ إضافة مزود» — يفتح الإعدادات على تبويب المزودين */
  onAddProvider: () => void;
  /** تحديث قائمة موديلات المزود بعد جلبها من الشبكة */
  onSettingsChange?: (next: AgentSettings) => void;
  disabled?: boolean;
}

export default function ModelPicker({
  settings,
  providerId,
  model,
  onSelect,
  onAddProvider,
  onSettingsChange,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);
  const [viewProvider, setViewProvider] = useState(providerId);
  const [activeIdx, setActiveIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshErr, setRefreshErr] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const connected = useMemo(() => connectedProviderIds(settings), [settings]);
  const viewCfg = settings.providers?.[viewProvider];
  const models = useMemo(() => viewCfg?.models ?? [], [viewCfg]);
  const stale = !viewCfg?.modelsFetchedAt || Date.now() - viewCfg.modelsFetchedAt > DAY_MS;

  const filtered = useMemo(() => {
    let pool = models;
    if (freeOnly) pool = pool.filter(isFreeModel);
    const q = query.trim().toLowerCase();
    if (q) pool = pool.filter((m) => m.toLowerCase().includes(q));
    return pool.slice(0, MAX_RESULTS);
  }, [models, freeOnly, query]);

  const freeCount = useMemo(() => models.filter(isFreeModel).length, [models]);

  const recent = useMemo(
    () => (settings.recentModels ?? []).filter((r) => r.providerId === viewProvider).slice(0, 3),
    [settings.recentModels, viewProvider]
  );

  const providerHasKey = !!viewCfg;
  const noProviders = connected.length === 0;

  // افتراضياً: افتح على مزود المحادثة الحالي
  const openPicker = () => {
    setViewProvider(providerId);
    setQuery("");
    setFreeOnly(false);
    setActiveIdx(0);
    setRefreshErr("");
    setOpen(true);
  };

  const closePicker = (focusBack = true) => {
    setOpen(false);
    if (focusBack) setTimeout(() => btnRef.current?.focus(), 0);
  };

  // إغلاق بالضغط خارجها
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  // تركيز حقل البحث عند الفتح
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => searchRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  // إبقاء العنصر المميز مرئياً
  useLayoutEffect(() => {
    if (!open) return;
    document.getElementById(`model-opt-${activeIdx}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  useEffect(() => setActiveIdx(0), [query, freeOnly, viewProvider]);

  const refreshModels = async () => {
    if (!viewCfg || !onSettingsChange) return;
    setRefreshing(true);
    setRefreshErr("");
    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseURL: viewCfg.baseURL, apiKey: viewCfg.apiKey }),
      });
      const data = (await res.json()) as { ok?: boolean; models?: string[]; error?: string };
      if (data?.ok) {
        const list = Array.isArray(data.models) ? data.models : [];
        onSettingsChange({
          ...settings,
          providers: {
            ...settings.providers,
            [viewProvider]: {
              ...viewCfg,
              status: "connected",
              models: list,
              modelsFetchedAt: Date.now(),
              lastError: undefined,
            },
          },
        });
      } else {
        setRefreshErr(data?.error || "تعذر تحديث قائمة الموديلات.");
      }
    } catch {
      setRefreshErr("تعذر الاتصال بالشبكة — تحقق من اتصالك.");
    } finally {
      setRefreshing(false);
    }
  };

  const choose = (pid: string, m: string) => {
    onSelect(pid, m);
    closePicker();
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closePicker();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const m = filtered[activeIdx];
      if (m) choose(viewProvider, m);
    }
  };

  const fullTitle = noProviders ? "لا يوجد مزود متصل — اضغط لإضافة مزود" : `${providerLabel(providerId)} — ${model}`;
  const activeFree = isFreeModel(model);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        ref={btnRef}
        type="button"
        onClick={() => {
          if (open) {
            closePicker();
            return;
          }
          if (noProviders) {
            // لا مزود متصل — الإعدادات على تبويب المزودين مباشرة
            onAddProvider();
            return;
          }
          openPicker();
        }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={noProviders ? "اختر موديلاً — أضف مزوداً أولاً" : `المزود والموديل: ${fullTitle}`}
        title={fullTitle}
        className="flex items-center gap-1 max-w-[120px] sm:max-w-[180px] h-9 px-2 rounded-xl border border-zinc-300 dark:border-white/15 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40"
      >
        <span className="truncate">
          {noProviders ? "اختر موديلاً" : `${providerLabel(providerId)} · ${shortModelName(model)}`}
        </span>
        {!noProviders && activeFree && (
          <span className="shrink-0 text-[9px] px-1 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
            مجاني
          </span>
        )}
        <ChevronDown size={12} className="shrink-0 opacity-60" />
      </button>

      {open && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="اختيار المزود والموديل"
          className="fixed inset-x-0 bottom-0 z-50 sm:absolute sm:inset-x-auto sm:bottom-full sm:mb-2 sm:start-0 sm:w-[min(430px,92vw)] rounded-t-2xl sm:rounded-2xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#2f2f2f] shadow-2xl overflow-hidden"
        >
          <div className="p-2.5 space-y-2 border-b border-zinc-200 dark:border-white/10">
            <div className="relative">
              <Search size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchRef}
                name="model-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="ابحث عن موديل..."
                aria-label="بحث في الموديلات"
                aria-controls="model-listbox"
                aria-activedescendant={filtered[activeIdx] ? `model-opt-${activeIdx}` : undefined}
                role="combobox"
                aria-expanded={true}
                autoComplete="off"
                className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent pe-8 ps-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {connected.map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    setViewProvider(pid);
                    setRefreshErr("");
                  }}
                  aria-pressed={viewProvider === pid}
                  className={`text-[11px] px-2 py-1 rounded-full border transition ${
                    viewProvider === pid
                      ? "bg-emerald-600 text-white border-emerald-600 font-semibold"
                      : "border-zinc-300 dark:border-white/15 hover:border-emerald-500"
                  }`}
                >
                  {providerLabel(pid)} ✓
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  closePicker(false);
                  onAddProvider();
                }}
                className="text-[11px] px-2 py-1 rounded-full border border-dashed border-zinc-400 dark:border-white/25 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1"
              >
                <Plus size={11} /> إضافة مزود
              </button>
            </div>
          </div>

          <div className="px-2.5 pt-2 flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setFreeOnly(false)}
              aria-pressed={!freeOnly}
              className={`text-[11px] px-2.5 py-1 rounded-full border ${
                !freeOnly
                  ? "border-zinc-900 dark:border-white text-zinc-900 dark:text-white font-semibold"
                  : "border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              الكل ({models.length})
            </button>
            <button
              type="button"
              onClick={() => setFreeOnly(true)}
              aria-pressed={freeOnly}
              className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border ${
                freeOnly
                  ? "bg-emerald-600 border-emerald-600 text-white font-semibold"
                  : "border-emerald-500/60 text-emerald-700 dark:text-emerald-400"
              }`}
            >
              <Gift size={10} /> مجاني {freeCount}
            </button>
            {(stale || models.length === 0) && onSettingsChange && (
              <button
                type="button"
                onClick={() => void refreshModels()}
                disabled={refreshing || !providerHasKey}
                className="ms-auto inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw size={10} className={refreshing ? "animate-spin" : ""} /> تحديث
              </button>
            )}
          </div>

          {recent.length > 0 && (
            <div className="px-2.5 pt-2">
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">☆ الأخيرة</p>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r) => (
                  <button
                    key={`${r.providerId}-${r.model}`}
                    type="button"
                    onClick={() => choose(r.providerId, r.model)}
                    className="text-[11px] font-mono px-2 py-1 rounded-md bg-zinc-100 dark:bg-white/10 hover:bg-zinc-200 dark:hover:bg-white/15 max-w-[200px] truncate"
                    dir="ltr"
                    title={r.model}
                  >
                    {shortModelName(r.model)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {refreshErr && (
            <p className="mx-2.5 mt-2 text-[11px] leading-4 rounded-lg px-2 py-1.5 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300" role="alert">
              {refreshErr}
            </p>
          )}

          <div
            id="model-listbox"
            role="listbox"
            aria-label="الموديلات المتاحة"
            className="my-2 max-h-[45vh] sm:max-h-[60vh] overflow-y-auto px-1.5"
          >
            {filtered.length === 0 ? (
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400 text-center py-6 leading-5 px-3">
                {models.length === 0
                  ? "لا توجد موديلات محفوظة لهذا المزود — اضغط «تحديث» لجلبها."
                  : freeOnly
                    ? "لا موديلات مجانية مطابقة."
                    : "لا نتائج مطابقة لبحثك."}
              </p>
            ) : (
              filtered.map((m, i) => {
                const current = viewProvider === providerId && m === model;
                return (
                  <button
                    key={m}
                    id={`model-opt-${i}`}
                    type="button"
                    role="option"
                    aria-selected={current}
                    onClick={() => choose(viewProvider, m)}
                    onMouseEnter={() => setActiveIdx(i)}
                    title={m}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] text-start ${
                      i === activeIdx ? "bg-zinc-100 dark:bg-white/10" : ""
                    } ${current ? "ring-1 ring-emerald-500/50" : ""}`}
                  >
                    <span className="w-3 shrink-0 text-emerald-600 dark:text-emerald-400">
                      {current ? <Check size={12} /> : null}
                    </span>
                    <span className="flex-1 truncate font-mono" dir="ltr">
                      {m}
                    </span>
                    {isFreeModel(m) && (
                      <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                        مجاني
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
