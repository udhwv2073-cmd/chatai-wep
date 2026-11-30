"use client";

import { AgentSettings, DEFAULT_SETTINGS } from "./types";

const KEY = "ai-chat:agent-settings:v1";

export function loadSettings(): AgentSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AgentSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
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
