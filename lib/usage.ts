"use client";

// سجل الاستهلاك — المرحلة 1.1
// يُحفظ في localStorage الآن (آخر 5000 سجل)، وسينتقل إلى IndexedDB في المرحلة 8.
// أي طلب إضافي (تسمية، تشكيل…) يُسجَّل kind:"helper" ولا يُرسل معه systemPrompt المستخدم.

import { pricePer1K } from "./tokens";

export type UsageKind = "chat" | "helper" | "compare";

export interface UsageRecord {
  id: string;
  ts: number;
  conversationId?: string;
  kind: UsageKind;
  providerId: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  costUSD: number | null;
  latencyMs: number;
  ok: boolean;
  errorStatus?: number;
}

const KEY = "ai-chat:usage:v1";
const MAX_RECORDS = 5000;

function readAll(): UsageRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as UsageRecord[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeAll(list: UsageRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_RECORDS)));
  } catch {
    // تجاهل — الاستهلاك ميزة غير حرجة
  }
}

export function generateUsageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/** سعر لكل مليون توكن كما يعيده المزود (OpenRouter يعيد نصاً لكل توكن — يُحوَّل في /api/models). */
export type PricingMap = Record<string, { prompt: number; completion: number }>;

/**
 * حل التكلفة بالدولار:
 * 1) pricing المزود (لكل مليون) إن وُجد للموديل،
 * 2) جدول lib/tokens.ts،
 * 3) وإلا null.
 */
export function resolveCostUSD(
  promptTokens: number,
  completionTokens: number,
  model: string,
  pricing?: PricingMap | null
): number | null {
  const p = pricing?.[model];
  if (p && Number.isFinite(p.prompt) && Number.isFinite(p.completion)) {
    return (promptTokens * p.prompt + completionTokens * p.completion) / 1_000_000;
  }
  const per1k = pricePer1K(model);
  if (per1k === null) return null;
  // جدولنا يقدّر سعر الإدخال فقط — نطبّقه على الإجمالي كتقريب معروض
  return ((promptTokens + completionTokens) / 1000) * per1k;
}

export function logUsage(rec: Omit<UsageRecord, "id" | "ts"> & { id?: string; ts?: number }): UsageRecord {
  const full: UsageRecord = {
    id: rec.id ?? generateUsageId(),
    ts: rec.ts ?? Date.now(),
    ...rec,
  } as UsageRecord;
  const all = readAll();
  all.unshift(full);
  writeAll(all.slice(0, MAX_RECORDS));
  try {
    window.dispatchEvent(new CustomEvent("ai-chat:usage-updated"));
  } catch {
    // ignore
  }
  return full;
}

export function listUsage(): UsageRecord[] {
  return readAll();
}

export function clearUsage() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export interface MonthStats {
  totalCost: number;
  unknownCost: number;
  count: number;
  failCount: number;
  avgLatencyMs: number;
  byProvider: { providerId: string; count: number; cost: number }[];
  byModel: { model: string; providerId: string; count: number; cost: number }[];
  /** آخر 30 يوماً: {date:"YYYY-MM-DD", cost, count} */
  daily: { date: string; cost: number; count: number }[];
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function monthStats(records: UsageRecord[], now = Date.now()): MonthStats {
  const d = new Date(now);
  const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const month = records.filter((r) => r.ts >= start);
  let totalCost = 0;
  let unknownCost = 0;
  let latSum = 0;
  let latN = 0;
  let failCount = 0;
  const byP = new Map<string, { count: number; cost: number }>();
  const byM = new Map<string, { count: number; cost: number; providerId: string }>();
  const byD = new Map<string, { cost: number; count: number }>();
  // تهيئة آخر 30 يوماً بأصفار حتى يخرج الرسم متصلاً
  for (let i = 29; i >= 0; i--) {
    const t = new Date(now - i * 24 * 60 * 60 * 1000);
    const k = dayKey(t.getTime());
    if (!byD.has(k)) byD.set(k, { cost: 0, count: 0 });
  }
  for (const r of month) {
    if (!r.ok) failCount++;
    if (typeof r.costUSD === "number") totalCost += r.costUSD;
    else unknownCost++;
    if (Number.isFinite(r.latencyMs) && r.latencyMs >= 0) {
      latSum += r.latencyMs;
      latN++;
    }
    const p = byP.get(r.providerId) ?? { count: 0, cost: 0 };
    p.count++;
    if (typeof r.costUSD === "number") p.cost += r.costUSD;
    byP.set(r.providerId, p);
    const mk = `${r.providerId}::${r.model}`;
    const m = byM.get(mk) ?? { count: 0, cost: 0, providerId: r.providerId };
    m.count++;
    if (typeof r.costUSD === "number") m.cost += r.costUSD;
    byM.set(mk, m);
    const dk = dayKey(r.ts);
    if (byD.has(dk)) {
      const e = byD.get(dk)!;
      e.count++;
      if (typeof r.costUSD === "number") e.cost += r.costUSD;
    }
  }
  return {
    totalCost,
    unknownCost,
    count: month.length,
    failCount,
    avgLatencyMs: latN ? Math.round(latSum / latN) : 0,
    byProvider: Array.from(byP.entries())
      .map(([providerId, v]) => ({ providerId, ...v }))
      .sort((a, b) => b.cost - a.cost || b.count - a.count),
    byModel: Array.from(byM.entries())
      .map(([k, v]) => ({ model: k.split("::")[1] ?? k, ...v }))
      .sort((a, b) => b.cost - a.cost || b.count - a.count),
    daily: Array.from(byD.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
}

/** مجموع استهلاك الشهر الحالي — للتنبيه 80% والمنع عند 100%. */
export function currentMonthCost(records?: UsageRecord[]): number {
  const list = records ?? readAll();
  return monthStats(list).totalCost;
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** تصدير السجل CSV (عربي، بترميز UTF-8 مع BOM ليتوافق مع Excel). */
export function usageToCSV(records: UsageRecord[]): string {
  const header = ["id", "التاريخ", "المحادثة", "النوع", "المزود", "الموديل", "توكنز الإدخال", "توكنز الإخراج", "التكلفة $", "الزمن ms", "ناجح", "حالة الخطأ"];
  const lines = [header.join(",")];
  for (const r of records) {
    lines.push(
      [
        csvCell(r.id),
        csvCell(new Date(r.ts).toISOString()),
        csvCell(r.conversationId ?? ""),
        csvCell(r.kind),
        csvCell(r.providerId),
        csvCell(r.model),
        csvCell(r.promptTokens),
        csvCell(r.completionTokens),
        csvCell(r.costUSD === null ? "" : r.costUSD.toFixed(6)),
        csvCell(r.latencyMs),
        csvCell(r.ok ? "نعم" : "لا"),
        csvCell(r.errorStatus ?? ""),
      ].join(",")
    );
  }
  return "﻿" + lines.join("\n");
}
