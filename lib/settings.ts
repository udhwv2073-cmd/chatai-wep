"use client";

import { AgentSettings, DEFAULT_SETTINGS, DEFAULT_SYSTEM_PROMPT } from "./types";

const LEGACY_EN_SYSTEM = "You are a helpful AI assistant. Answer clearly and concisely.";

const KEY = "ai-chat:agent-settings:v1";

export function loadSettings(): AgentSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AgentSettings>;
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    // ترحيل: من كان يستخدم الافتراضي الإنجليزي القديم ينال الافتراضي العربي الجديد
    if (!parsed.systemPrompt || parsed.systemPrompt === LEGACY_EN_SYSTEM) {
      merged.systemPrompt = DEFAULT_SYSTEM_PROMPT;
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: AgentSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // تجاهل أخطاء التخزين (وضع التصفح الخاص مثلاً)
  }
}
