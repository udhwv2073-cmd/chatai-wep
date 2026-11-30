"use client";

import { useEffect, useRef } from "react";
import { useChat } from "ai/react";
import { Sparkles, Square } from "lucide-react";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import { AgentSettings } from "@/lib/types";
import { ChatMessage } from "@/lib/types";

interface Props {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  settings: AgentSettings;
  onMessagesChange: (conversationId: string, messages: ChatMessage[], firstUserText?: string) => void;
}

export default function ChatWindow({ conversationId, initialMessages, settings, onMessagesChange }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  const { messages, input, setInput, handleSubmit, isLoading, stop, setMessages } = useChat({
    api: "/api/chat",
    body: {
      baseURL: settings.baseURL,
      apiKey: settings.apiKey,
      model: settings.model,
      systemPrompt: settings.systemPrompt,
    },
    initialMessages: initialMessages.map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
    onFinish: (msg) => {
      // يُحفظ تلقائياً عبر useEffect أدناه عند تغير messages
      void msg;
    },
  });

  // عند تبديل المحادثة: حمّل رسائلها
  useEffect(() => {
    setMessages(
      initialMessages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // حفظ تلقائي في LocalStorage عند كل تغير
  const firstUserTextRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!conversationId) return;
    if (messages.length === 0) return;
    const mapped: ChatMessage[] = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        createdAt: Date.now(),
      }));
    const firstUser = messages.find((m) => m.role === "user")?.content;
    if (firstUser && !firstUserTextRef.current) firstUserTextRef.current = firstUser;
    // صفّر المرجع عند تغير المحادثة
    onMessagesChange(conversationId, mapped, firstUser);
  }, [messages, conversationId, onMessagesChange]);

  // صفّر مرجع أول رسالة عند تبديل المحادثة
  useEffect(() => {
    firstUserTextRef.current = undefined;
  }, [conversationId]);

  // تمرير تلقائي للأسفل أثناء التوليد
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isLoading ? "auto" : "smooth" });
  }, [messages, isLoading]);

  const send = () => {
    if (!input.trim() || isLoading) return;
    handleSubmit(new Event("submit") as unknown as React.FormEvent<HTMLFormElement>);
  };

  if (!conversationId) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-500 text-sm">
        اختر محادثة أو ابدأ واحدة جديدة
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full">
      {/* الرسائل */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="text-center mt-16 space-y-4" dir="rtl">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-600 flex items-center justify-center text-white">
                <Sparkles size={26} />
              </div>
              <h1 className="text-2xl font-bold">كيف أقدر أساعدك اليوم؟</h1>
              <p className="text-sm text-zinc-500 max-w-md mx-auto leading-6">
                اكتب سؤالك بالأسفل. يمكنك تغيير الموديل أو الوكيل (OpenRouter / Ollama / n8n / Flowise)
                من زر الإعدادات في الشريط الجانبي.
              </p>
              <div className="grid sm:grid-cols-2 gap-2 max-w-lg mx-auto text-start">
                {[
                  "اشرح لي مفهوم الـ Streaming في الذكاء الاصطناعي",
                  "اكتب كود Python لدالة تحسب المتوسط",
                  "ما الفرق بين REST و GraphQL؟",
                  "ساعدني أكتب بريداً احترافياً بالعربية",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => setInput(s)}
                    className="text-[13px] text-start border border-zinc-300 dark:border-white/15 rounded-xl px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <MessageBubble
              key={m.id}
              message={{ id: m.id, role: m.role as "user" | "assistant", content: m.content }}
              isStreaming={isLoading && i === messages.length - 1 && m.role === "assistant"}
            />
          ))}

          {isLoading && (
            <button
              onClick={stop}
              className="flex items-center gap-2 text-xs border border-zinc-300 dark:border-white/15 rounded-full px-4 py-2 hover:bg-zinc-100 dark:hover:bg-white/10 mx-auto"
            >
              <Square size={12} fill="currentColor" />
              إيقاف التوليد
            </button>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* الإدخال */}
      <div className="p-4 pt-1">
        <ChatInput value={input} onChange={setInput} onSend={send} onStop={stop} isLoading={isLoading} />
      </div>
    </div>
  );
}
