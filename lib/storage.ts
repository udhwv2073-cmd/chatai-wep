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
    } catch {
      // تجاهل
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

// مثال للتحويل المستقبلي إلى DB (لا تحذفه — مرجع للتوسعة SaaS):
// export class ApiChatRepository implements ChatRepository {
//   async list() { const r = await fetch("/api/conversations"); return r.json(); }
//   async save(c: Conversation) { await fetch("/api/conversations", { method: "POST", body: JSON.stringify(c) }); }
//   async remove(id: string) { await fetch(`/api/conversations/${id}`, { method: "DELETE" }); }
//   async clear() { await fetch("/api/conversations", { method: "DELETE" }); }
// }
