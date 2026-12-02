// مكتبة برومبتات المستخدم — LocalStorage خفيف، بدون مكتبات.
"use client";

import { generateId } from "./utils";

export interface CustomPrompt {
  id: string;
  label: string;
  prompt: string;
  createdAt: number;
}

const KEY = "ai-chat:custom-prompts:v1";

export function loadPrompts(): CustomPrompt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as CustomPrompt[];
    return Array.isArray(arr) ? arr.sort((a, b) => b.createdAt - a.createdAt) : [];
  } catch {
    return [];
  }
}

function persist(list: CustomPrompt[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // تجاهل (وضع خاص/حصة ممتلئة)
  }
}

export function addPrompt(label: string, prompt: string): CustomPrompt[] {
  const cleanLabel = label.trim().slice(0, 40) || "برومبت محفوظ";
  const cleanPrompt = prompt.trim().slice(0, 2000);
  if (!cleanPrompt) return loadPrompts();
  const item: CustomPrompt = { id: generateId(), label: cleanLabel, prompt: cleanPrompt, createdAt: Date.now() };
  const next = [item, ...loadPrompts()];
  persist(next);
  return next;
}

export function removePrompt(id: string): CustomPrompt[] {
  const next = loadPrompts().filter((p) => p.id !== id);
  persist(next);
  return next;
}
