"use client";

// تقييم الردود 👍👎 — مخزن محلياً، جاهز للترحيل لـ DB مستقبلاً.
const KEY = "ai-chat:feedback:v1";

export type FeedbackValue = 1 | -1;

function readAll(): Record<string, FeedbackValue> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const o = JSON.parse(raw) as Record<string, number>;
    return typeof o === "object" && o !== null ? (o as Record<string, FeedbackValue>) : {};
  } catch {
    return {};
  }
}

export function getFeedback(id: string): FeedbackValue | null {
  return readAll()[id] ?? null;
}

export function setFeedback(id: string, value: FeedbackValue | null): Record<string, FeedbackValue> {
  const all = readAll();
  if (value === null) delete all[id];
  else all[id] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // تجاهل — التقييم ميزة غير حرجة
  }
  return all;
}
