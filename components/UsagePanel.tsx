"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X, Download, Trash2 } from "lucide-react";
import { clearUsage, currentMonthCost, listUsage, monthStats, usageToCSV, type UsageRecord } from "@/lib/usage";
import { providerLabel, shortModelName } from "@/lib/providers";

interface Props {
  open: boolean;
  onClose: () => void;
  budgetUSD: number | null | undefined;
  onSaveBudget: (v: number | null) => void;
}

function fmtUSD(v: number): string {
  if (v === 0) return "$0";
  if (v < 0.01) return `$${v.toFixed(4)}`;
  if (v < 1) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(2)}`;
}

export default function UsagePanel({ open, onClose, budgetUSD, onSaveBudget }: Props) {
  const [records, setRecords] = useState<UsageRecord[]>([]);
  const [budgetDraft, setBudgetDraft] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setRecords(listUsage());
    setBudgetDraft(budgetUSD && budgetUSD > 0 ? String(budgetUSD) : "");
    const onUpd = () => setRecords(listUsage());
    window.addEventListener("ai-chat:usage-updated", onUpd);
    return () => window.removeEventListener("ai-chat:usage-updated", onUpd);
  }, [open, budgetUSD]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("button")?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open, onClose]);

  const stats = useMemo(() => monthStats(records), [records]);
  const spent = currentMonthCost(records);
  const budget = budgetUSD && budgetUSD > 0 ? budgetUSD : null;
  const pct = budget ? Math.min(100, (spent / budget) * 100) : 0;
  const maxDay = Math.max(1, ...stats.daily.map((d) => d.count));

  if (!open) return null;

  const exportCSV = () => {
    const csv = usageToCSV(records);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `usage-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const saveBudget = () => {
    const v = budgetDraft.trim();
    if (!v) {
      onSaveBudget(null);
      return;
    }
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return;
    onSaveBudget(n);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose} dir="rtl">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="لوحة الاستهلاك والميزانية"
        className="w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[#2f2f2f] border border-zinc-200 dark:border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-white/10 sticky top-0 bg-white dark:bg-[#2f2f2f]">
          <h2 className="text-base font-bold">الاستهلاك والميزانية</h2>
          <button onClick={onClose} aria-label="إغلاق لوحة الاستهلاك" className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3">
              <p className="text-[11px] text-zinc-500">مجموع هذا الشهر</p>
              <p className="text-lg font-bold font-mono" dir="ltr">{fmtUSD(stats.totalCost)}</p>
            </div>
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3">
              <p className="text-[11px] text-zinc-500">الطلبات</p>
              <p className="text-lg font-bold tabular-nums">{stats.count}</p>
            </div>
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3">
              <p className="text-[11px] text-zinc-500">الفاشلة</p>
              <p className="text-lg font-bold tabular-nums">
                {stats.failCount} <span className="text-[11px] font-normal">({stats.count ? Math.round((stats.failCount / stats.count) * 100) : 0}%)</span>
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3">
              <p className="text-[11px] text-zinc-500">متوسط الرد</p>
              <p className="text-lg font-bold tabular-nums">{stats.avgLatencyMs ? `${(stats.avgLatencyMs / 1000).toFixed(1)}s` : "—"}</p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[13px] font-semibold">حد الميزانية الشهري (اختياري، بالدولار)</p>
              {budget && spent >= budget * 0.8 && spent < budget && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  تنبيه: تجاوزت 80% من الميزانية
                </span>
              )}
              {budget && spent >= budget && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-300">
                  تم تجاوز الحد — يُطلب تأكيد لكل رسالة مدفوعة
                </span>
              )}
            </div>
            {budget && (
              <div className="mt-2 h-2 rounded-full bg-zinc-100 dark:bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="نسبة استهلاك الميزانية">
                <div className={`h-full transition-all ${spent >= budget ? "bg-red-500" : spent >= budget * 0.8 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
              </div>
            )}
            <div className="flex gap-2 mt-2">
              <input
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                inputMode="decimal"
                placeholder="مثال: 5"
                aria-label="حد الميزانية الشهري بالدولار"
                dir="ltr"
                className="flex-1 rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button onClick={saveBudget} aria-label="حفظ حد الميزانية" className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold">
                حفظ
              </button>
              {budget && (
                <button onClick={() => { setBudgetDraft(""); onSaveBudget(null); }} aria-label="إزالة حد الميزانية" className="px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-sm hover:bg-zinc-100 dark:hover:bg-white/10">
                  إزالة
                </button>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 mt-1.5 leading-5">عند 80% يظهر تنبيه، وعند 100% يُطلب تأكيد قبل كل رسالة لموديل مدفوع. الموديلات المجانية لا تتأثر.</p>
          </div>

          <div>
            <p className="text-[13px] font-semibold mb-1.5">آخر 30 يوماً (عدد الطلبات)</p>
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3" dir="ltr">
              <svg viewBox="0 0 300 80" className="w-full h-20" role="img" aria-label="رسم بياني يومي لآخر 30 يوماً">
                {stats.daily.map((d, i) => {
                  const h = Math.max(2, (d.count / maxDay) * 70);
                  return <rect key={d.date} x={i * 10 + 2} y={78 - h} width={7} height={h} rx={1.5} className="fill-emerald-500/80" />;
                })}
              </svg>
              <p className="text-[10px] text-zinc-500 text-center" dir="rtl">{stats.daily[0]?.date} ← {stats.daily[stats.daily.length - 1]?.date}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <p className="text-[13px] font-semibold mb-1.5">حسب المزود</p>
              <div className="space-y-1.5">
                {stats.byProvider.length === 0 && <p className="text-[12px] text-zinc-500">لا بيانات بعد — أرسل رسالة أولاً.</p>}
                {stats.byProvider.map((p) => (
                  <div key={p.providerId} className="flex items-center justify-between text-[12px] rounded-lg border border-zinc-200 dark:border-white/10 px-2.5 py-1.5">
                    <span className="font-semibold">{providerLabel(p.providerId)}</span>
                    <span className="tabular-nums text-zinc-500">{p.count} • <span dir="ltr" className="font-mono">{fmtUSD(p.cost)}</span></span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[13px] font-semibold mb-1.5">حسب الموديل</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {stats.byModel.length === 0 && <p className="text-[12px] text-zinc-500">لا بيانات بعد.</p>}
                {stats.byModel.slice(0, 20).map((m) => (
                  <div key={`${m.providerId}::${m.model}`} className="flex items-center justify-between gap-2 text-[12px] rounded-lg border border-zinc-200 dark:border-white/10 px-2.5 py-1.5">
                    <span className="font-mono truncate" dir="ltr" title={m.model}>{shortModelName(m.model)}</span>
                    <span className="tabular-nums text-zinc-500 shrink-0">{m.count} • <span dir="ltr" className="font-mono">{fmtUSD(m.cost)}</span></span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={exportCSV} aria-label="تصدير سجل الاستهلاك CSV" className="flex-1 inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10">
              <Download size={15} /> تصدير CSV
            </button>
            <button
              onClick={() => { clearUsage(); setRecords([]); }}
              aria-label="مسح سجل الاستهلاك"
              className="inline-flex items-center gap-1.5 text-[13px] px-3 py-2.5 rounded-xl border border-red-300 dark:border-red-500/30 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10"
            >
              <Trash2 size={15} /> مسح
            </button>
          </div>
          {stats.unknownCost > 0 && <p className="text-[11px] text-zinc-500">ملاحظة: {stats.unknownCost} طلباً بسعر غير معروف (لا pricing من المزود ولا جدول).</p>}
        </div>
      </div>
    </div>
  );
}
