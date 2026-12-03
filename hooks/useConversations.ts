"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chatRepository } from "@/lib/storage";
import { Conversation, ChatMessage } from "@/lib/types";
import { conversationTitleFromMessage, generateId } from "@/lib/utils";

/**
 * يشتق مصدر العنوان للمحادثات القديمة (قبل حقل titleSource):
 * عنوان يساوي الاحتياطي المحسوب من أول رسالة ← "fallback"، وإلا ← "manual".
 * لا يرسل أي طلب شبكة — اشتقاق محلي فقط.
 */
export function resolveTitleSource(c: Conversation): "fallback" | "ai" | "manual" {
  if (c.titleSource) return c.titleSource;
  const firstUser = c.messages.find((m) => m.role === "user")?.content ?? "";
  const fb = firstUser ? conversationTitleFromMessage(firstUser) : "محادثة جديدة";
  return c.title === fb ? "fallback" : "manual";
}

export function useConversations(model: string) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // مرآة ref لتفادي stale closure في persistMessages
  const conversationsRef = useRef<Conversation[]>([]);
  conversationsRef.current = conversations;
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await chatRepository.list();
        if (cancelled) return;
        setConversations(list);
        setActiveId(list[0]?.id ?? null);
      } catch {
        if (!cancelled) setConversations([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const createConversation = useCallback((): string => {
    const now = Date.now();
    const c: Conversation = {
      id: generateId(),
      title: "محادثة جديدة",
      titleSource: "fallback",
      messages: [],
      createdAt: now,
      updatedAt: now,
      model,
    };
    setConversations((prev) => [c, ...prev]);
    setActiveId(c.id);
    chatRepository.save(c).catch(() => {});
    return c.id;
  }, [model]);

  /** ينشئ محادثة جاهزة برسائلها (مثل حفظ نتيجة المقارنة) ويجعلها النشطة */
  const createConversationWith = useCallback(
    async (msgs: ChatMessage[]): Promise<string> => {
      const now = Date.now();
      const firstUser = msgs.find((m) => m.role === "user")?.content ?? "";
      const c: Conversation = {
        id: generateId(),
        title: firstUser ? conversationTitleFromMessage(firstUser) : "محادثة جديدة",
        titleSource: "fallback",
        messages: msgs,
        createdAt: now,
        updatedAt: now,
        model,
      };
      setConversations((prev) => [c, ...prev]);
      setActiveId(c.id);
      await chatRepository.save(c).catch(() => {});
      return c.id;
    },
    [model]
  );

  const selectConversation = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  const renameConversation = useCallback((id: string, title: string) => {
    const clean = title.trim().slice(0, 80) || "محادثة جديدة";
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title: clean, titleSource: "manual", updatedAt: Date.now() } : c)));
    const cur = conversationsRef.current.find((c) => c.id === id);
    if (cur) chatRepository.save({ ...cur, title: clean, titleSource: "manual", updatedAt: Date.now() }).catch(() => {});
  }, []);

  /** يسمّي المحادثة بالعنوان المولّد تلقائياً — فقط إن لم يُعِد المستخدم تسميتها يدوياً */
  const autoTitleConversation = useCallback((id: string, title: string) => {
    const clean = title.trim().slice(0, 60);
    if (!clean) return;
    const cur = conversationsRef.current.find((c) => c.id === id);
    if (!cur) return;
    // لا تتجاوز تسمية المستخدم اليدوية أبداً — المحادثات القديمة تُشتق حالتها من عنوانها
    if (resolveTitleSource(cur) === "manual") return;
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: clean, titleSource: "ai", updatedAt: Date.now() } : c))
    );
    chatRepository.save({ ...cur, title: clean, titleSource: "ai", updatedAt: Date.now() }).catch(() => {});
  }, []);

  const togglePin = useCallback((id: string) => {
    setConversations((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
      return [...next].sort(
        (a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || b.updatedAt - a.updatedAt
      );
    });
    const cur = conversationsRef.current.find((c) => c.id === id);
    if (cur) chatRepository.save({ ...cur, pinned: !cur.pinned }).catch(() => {});
  }, []);

  const setConversationFolder = useCallback((id: string, folder: string) => {
    const clean = folder.trim().slice(0, 30);
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, folder: clean || undefined, updatedAt: Date.now() } : c)));
    const cur = conversationsRef.current.find((c) => c.id === id);
    if (cur) chatRepository.save({ ...cur, folder: clean || undefined, updatedAt: Date.now() }).catch(() => {});
  }, []);

  const deleteConversation = useCallback((id: string) => {
    const current = conversationsRef.current;
    const next = current.filter((c) => c.id !== id);
    setConversations(next);
    if (activeIdRef.current === id) {
      setActiveId(next[0]?.id ?? null);
    }
    chatRepository.remove(id).catch(() => {});
  }, []);

  const persistMessages = useCallback(
    async (conversationId: string, messages: ChatMessage[], firstUserText?: string) => {
      const current = conversationsRef.current.find((c) => c.id === conversationId);
      if (!current) return;
      const needsTitle =
        (current.title === "محادثة جديدة" || current.messages.length === 0) && !!firstUserText;
      const title = needsTitle ? conversationTitleFromMessage(firstUserText!) : current.title;
      const updated: Conversation = {
        ...current,
        messages,
        title,
        // الاحتياطي المولّد محلياً قابل للاستبدال بالمولّد الذكي، واليدوي محمي، والقديم يُشتق محلياً
        titleSource: needsTitle ? "fallback" : current.titleSource ?? resolveTitleSource(current),
        updatedAt: Date.now(),
      };
      // أعد الترتيب حسب الأحدث حتى تصعد المحادثة النشطة للأعلى فوراً
      setConversations((prev) =>
        [updated, ...prev.filter((c) => c.id !== conversationId)].sort((a, b) => b.updatedAt - a.updatedAt)
      );
      try {
        await chatRepository.save(updated);
      } catch {
        // تجاهل أخطاء التخزين (وضع التصفح الخاص / امتلاء الحصة)
      }
    },
    []
  );

  return {
    conversations,
    active,
    activeId,
    loaded,
    createConversation,
    createConversationWith,
    selectConversation,
    deleteConversation,
    renameConversation,
    autoTitleConversation,
    togglePin,
    setConversationFolder,
    persistMessages,
  };
}
