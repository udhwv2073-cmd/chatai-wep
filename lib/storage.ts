"use client";

import { Conversation } from "./types";

// ─────────────────────────────────────────────
// طبقة التخزين (Repository Pattern)
// حالياً: LocalStorage. مستقبلاً: استبدل تنفيذ هذه الواجهة
// بـ API calls إلى /api/conversations (Prisma + Postgres)
// دون تغيير باقي الكود.
// ─────────────────────────────────────────────

export interface ChatRepository {
  list(): Promise<Conversation[]>;
  save(c: Conversation): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

const KEY = "ai-chat:conversations:v1";

class LocalStorageRepository implements ChatRepository {
  private readAll(): Conversation[] {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw) as Conversation[];
      return Array.isArray(arr) ? arr.sort((a, b) => b.updatedAt - a.updatedAt) : [];
    } catch {
      return [];
    }
  }

  private writeAll(list: Conversation[]) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (e) {
      // الحصة ممتلئة — ننبه المستخدم بدل الصمت
      if (typeof window !== "undefined") {
        const isQuota =
          e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22);
        if (isQuota) {
          window.dispatchEvent(new CustomEvent("ai-chat:quota-exceeded"));
        }
      }
    }
  }

  async list(): Promise<Conversation[]> {
    return this.readAll();
  }

  async save(c: Conversation): Promise<void> {
    const all = this.readAll();
    const i = all.findIndex((x) => x.id === c.id);
    if (i >= 0) all[i] = c;
    else all.unshift(c);
    this.writeAll(all);
  }

  async remove(id: string): Promise<void> {
    this.writeAll(this.readAll().filter((x) => x.id !== id));
  }

  async clear(): Promise<void> {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  }
}

export const chatRepository: ChatRepository = new LocalStorageRepository();

export const CONVERSATIONS_KEY = KEY;

/** حجم المحادثات المخزنة بالبايت (تقريبي) + نسبة من ~5MB */
export function getConversationsUsage(): { bytes: number; percent: number } {
  if (typeof window === "undefined") return { bytes: 0, percent: 0 };
  try {
    const raw = localStorage.getItem(KEY) ?? "";
    const bytes = new TextEncoder().encode(raw).length;
    return { bytes, percent: Math.min(100, (bytes / (5 * 1024 * 1024)) * 100) };
  } catch {
    return { bytes: 0, percent: 0 };
  }
}

export function exportAllConversations(): string {
  if (typeof window === "undefined") return "[]";
  return localStorage.getItem(KEY) ?? "[]";
}

/** استيراد نسخة احتياطية — يدمج بالمعرف ويتجاهل التالف. يرجع عدد المستورد */
export function importConversations(json: string): number {
  const arr = JSON.parse(json) as Conversation[];
  if (!Array.isArray(arr)) throw new Error("not-array");
  const valid = arr.filter(
    (c) => c && typeof c.id === "string" && typeof c.title === "string" && Array.isArray(c.messages)
  );
  if (typeof window === "undefined") return 0;
  const raw = localStorage.getItem(KEY);
  const existing: Conversation[] = raw ? (JSON.parse(raw) as Conversation[]) : [];
  const byId = new Map(existing.map((c) => [c.id, c]));
  for (const c of valid.slice(0, 1000)) byId.set(c.id, c);
  localStorage.setItem(KEY, JSON.stringify(Array.from(byId.values())));
  return valid.length;
}

// مثال للتحويل المستقبلي إلى DB (لا تحذفه — مرجع للتوسعة SaaS):
// export class ApiChatRepository implements ChatRepository {
//   async list() { const r = await fetch("/api/conversations"); return r.json(); }
//   async save(c: Conversation) { await fetch("/api/conversations", { method: "POST", body: JSON.stringify(c) }); }
//   async remove(id: string) { await fetch(`/api/conversations/${id}`, { method: "DELETE" }); }
//   async clear() { await fetch("/api/conversations", { method: "DELETE" }); }
// }
