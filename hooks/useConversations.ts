"use client";

import { useCallback, useEffect, useState } from "react";
import { chatRepository } from "@/lib/storage";
import { Conversation, ChatMessage } from "@/lib/types";
import { conversationTitleFromMessage, generateId } from "@/lib/utils";

export function useConversations(model: string) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const list = await chatRepository.list();
      setConversations(list);
      setActiveId(list[0]?.id ?? null);
      setLoaded(true);
    })();
  }, []);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const createConversation = useCallback((): string => {
    const now = Date.now();
    const c: Conversation = {
      id: generateId(),
      title: "محادثة جديدة",
      messages: [],
      createdAt: now,
      updatedAt: now,
      model,
    };
    setConversations((prev) => [c, ...prev]);
    setActiveId(c.id);
    chatRepository.save(c);
    return c.id;
  }, [model]);

  const selectConversation = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeId === id) setActiveId(next[0]?.id ?? null);
        return next;
      });
      chatRepository.remove(id);
    },
    [activeId]
  );

  const persistMessages = useCallback(
    async (conversationId: string, messages: ChatMessage[], firstUserText?: string) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          const needsTitle =
            (c.title === "محادثة جديدة" || c.messages.length === 0) && firstUserText;
          return {
            ...c,
            messages,
            title: needsTitle ? conversationTitleFromMessage(firstUserText!) : c.title,
            updatedAt: Date.now(),
          };
        })
      );
      // نحفظ نسخة محدثة في الـ storage
      const current = conversations.find((c) => c.id === conversationId);
      if (current) {
        const needsTitle =
          (current.title === "محادثة جديدة" || current.messages.length === 0) && firstUserText;
        await chatRepository.save({
          ...current,
          messages,
          title: needsTitle ? conversationTitleFromMessage(firstUserText!) : current.title,
          updatedAt: Date.now(),
        });
      }
    },
    [conversations]
  );

  return {
    conversations,
    active,
    activeId,
    loaded,
    createConversation,
    selectConversation,
    deleteConversation,
    persistMessages,
  };
}
