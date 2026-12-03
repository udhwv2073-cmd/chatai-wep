"use client";

import { AgentSettings, DEFAULT_SETTINGS, DEFAULT_SYSTEM_PROMPT, ProviderConfig } from "./types";
import { CUSTOM_PROVIDER_ID, getPreset, matchProviderIdByBaseURL, PRESETS } from "./providers";

const LEGACY_EN_SYSTEM = "You are a helpful AI assistant. Answer clearly and concisely.";

/** إصدار متعدد المزودين */
const KEY_V2 = "ai-chat:agent-settings:v2";
/** الإصدار القديم (مزود واحد) — يبقى في التخزين بعد الترحيل */
const KEY_V1 = "ai-chat:agent-settings:v1";

export const SETTINGS_KEY = KEY_V2;

/** نسخة مستقلة من الافتراضي حتى لا يعدّل أحدهم الكائن المشترك */
function defaultSettings(): AgentSettings {
  return {
    ...DEFAULT_SETTINGS,
    providers: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.providers).map(([id, c]) => [id, { ...c, models: [...c.models] }])
    ),
    recentModels: [],
  };
}

export function loadSettings(): AgentSettings {
  if (typeof window === "undefined") return defaultSettings();
  try {
    const rawV2 = localStorage.getItem(KEY_V2);
    if (rawV2) return sanitize(JSON.parse(rawV2) as Partial<AgentSettings>);

    const rawV1 = localStorage.getItem(KEY_V1);
    if (rawV1) {
      const migrated = migrateV1(JSON.parse(rawV1) as LegacySettings);
      // لا نحذف v1 — نكتب فقط الإصدار الجديد
      saveSettings(migrated);
      return migrated;
    }
    return defaultSettings();
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: AgentSettings) {
  try {
    localStorage.setItem(KEY_V2, JSON.stringify(s));
  } catch {
    // تجاهل أخطاء التخزين (وضع التصفح الخاص مثلاً)
  }
}

interface LegacySettings {
  baseURL?: string;
  apiKey?: string;
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

/** ترحيل إصدار «مزود واحد» إلى إعدادات متعددة المزودين (لا يحذف القديم) */
function migrateV1(old: LegacySettings): AgentSettings {
  const baseURL = (old.baseURL ?? "").trim() || PRESETS[0].baseURL;
  const providerId = matchProviderIdByBaseURL(baseURL) ?? CUSTOM_PROVIDER_ID;
  const model = (old.model ?? "").trim() || getPreset(providerId)?.defaultModel || DEFAULT_SETTINGS.model;
  const systemPrompt =
    !old.systemPrompt || old.systemPrompt === LEGACY_EN_SYSTEM ? DEFAULT_SYSTEM_PROMPT : old.systemPrompt;

  const providers: Record<string, ProviderConfig> = {
    [providerId]: {
      apiKey: old.apiKey ?? "",
      baseURL,
      status: "untested",
      models: [],
    },
  };

  return {
    providers,
    activeProviderId: providerId,
    model,
    recentModels: [{ providerId, model }],
    systemPrompt,
    temperature: typeof old.temperature === "number" ? old.temperature : DEFAULT_SETTINGS.temperature,
    maxTokens: typeof old.maxTokens === "number" ? old.maxTokens : DEFAULT_SETTINGS.maxTokens,
  };
}

/** يضمن وجود مزود نشط صالح، وينظّف الحقول الناقصة من بيانات قديمة/تالفة */
function sanitize(parsed: Partial<AgentSettings>): AgentSettings {
  const base = defaultSettings();
  const providers: Record<string, ProviderConfig> = {};
  for (const [id, c] of Object.entries(parsed.providers ?? {})) {
    if (!c || typeof c !== "object") continue;
    const pricing: ProviderConfig["pricing"] = {};
    if (c.pricing && typeof c.pricing === "object") {
      for (const [m, p] of Object.entries(c.pricing as Record<string, unknown>)) {
        const o = p as { prompt?: unknown; completion?: unknown } | null;
        if (o && Number.isFinite(o.prompt as number) && Number.isFinite(o.completion as number)) {
          pricing[m] = { prompt: Number(o.prompt), completion: Number(o.completion) };
        }
      }
    }
    providers[id] = {
      apiKey: typeof c.apiKey === "string" ? c.apiKey : "",
      baseURL: typeof c.baseURL === "string" ? c.baseURL : getPreset(id)?.baseURL ?? "",
      status: c.status === "connected" || c.status === "error" ? c.status : "untested",
      models: Array.isArray(c.models) ? c.models.filter((m): m is string => typeof m === "string") : [],
      modelsFetchedAt: typeof c.modelsFetchedAt === "number" ? c.modelsFetchedAt : undefined,
      lastError: typeof c.lastError === "string" ? c.lastError : undefined,
      ...(Object.keys(pricing).length ? { pricing } : {}),
    };
  }
  if (Object.keys(providers).length === 0) return base;

  const activeProviderId =
    parsed.activeProviderId && providers[parsed.activeProviderId] ? parsed.activeProviderId : Object.keys(providers)[0];

  const systemPrompt =
    !parsed.systemPrompt || parsed.systemPrompt === LEGACY_EN_SYSTEM ? DEFAULT_SYSTEM_PROMPT : parsed.systemPrompt;

  const fb = Array.isArray(parsed.fallbackChain)
    ? parsed.fallbackChain
        .filter(
          (r): r is { providerId: string; model: string } =>
            !!r && typeof r.providerId === "string" && typeof r.model === "string" && !!r.model.trim()
        )
        .slice(0, 4)
    : [];
  const ar = parsed.autoRouter && typeof parsed.autoRouter === "object" ? parsed.autoRouter : undefined;
  const validPair = (p: unknown): p is { providerId: string; model: string } =>
    !!p && typeof (p as { providerId?: unknown }).providerId === "string" && typeof (p as { model?: unknown }).model === "string";
  const budget =
    typeof parsed.monthlyBudgetUSD === "number" && Number.isFinite(parsed.monthlyBudgetUSD) && parsed.monthlyBudgetUSD > 0
      ? parsed.monthlyBudgetUSD
      : null;

  return {
    providers,
    activeProviderId,
    model: (parsed.model ?? "").trim() || getPreset(activeProviderId)?.defaultModel || base.model,
    recentModels: Array.isArray(parsed.recentModels)
      ? parsed.recentModels
          .filter((r): r is { providerId: string; model: string } => !!r && typeof r.providerId === "string" && typeof r.model === "string")
          .slice(0, 5)
      : [],
    systemPrompt,
    temperature: typeof parsed.temperature === "number" ? parsed.temperature : base.temperature,
    maxTokens: typeof parsed.maxTokens === "number" ? parsed.maxTokens : base.maxTokens,
    fallbackChain: fb,
    autoRouter: ar
      ? {
          enabled: ar.enabled === true,
          fast: validPair(ar.fast) ? ar.fast : { providerId: activeProviderId, model: base.model },
          strong: validPair(ar.strong) ? ar.strong : { providerId: activeProviderId, model: base.model },
        }
      : base.autoRouter,
    monthlyBudgetUSD: budget,
  };
}
