"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "ai/react";
import { Sparkles, Square, AlertTriangle, RotateCcw } from "lucide-react";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import CompareView from "./CompareView";
import { AgentSettings } from "@/lib/types";
import { ChatMessage } from "@/lib/types";
import { estimateTokens } from "@/lib/tokens";
import { addPrompt, loadPrompts, removePrompt, type CustomPrompt } from "@/lib/prompts";

interface Props {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  settings: AgentSettings;
  onMessagesChange: (conversationId: string, messages: ChatMessage[], firstUserText?: string) => void;
}

const DEFAULT_CARDS = [
  { label: "اكتب بريدا رسميا", prompt: "اكتب بريدا رسميا بالعربية" },
  { label: "لخص نصا", prompt: "لخص النص التالي في 5 نقاط: " },
  { label: "صحح لغتي", prompt: "صحح لغويا النص التالي: " },
  { label: "ترجم", prompt: "ترجم النص التالي: " },
];

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportConversationMD(msgs: { role: string; content: string }[]) {
  const lines = msgs.map((m) =>
    m.role === "user" ? `## 🙋 أنت\n\n${m.content}` : `## 🤖 المساعد\n\n${m.content}`
  );
  downloadFile(
    `chat-${new Date().toISOString().slice(0, 10)}.md`,
    `# محادثة AI Chat\n\n${lines.join("\n\n---\n\n")}\n`,
    "text/markdown"
  );
}

function exportConversationJSON(id: string | null, msgs: { role: string; content: string }[]) {
  downloadFile(
    `chat-${(id ?? "export").slice(0, 8)}.json`,
    JSON.stringify({ id, exportedAt: new Date().toISOString(), messages: msgs }, null, 2),
    "application/json"
  );
}

export default function ChatWindow({ conversationId, initialMessages, settings, onMessagesChange }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [stickToBottom, setStickToBottom] = useState(true);
  const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>([]);
  const [compareMode, setCompareMode] = useState(false);

  useEffect(() => {
    setCustomPrompts(loadPrompts());
  }, []);

  const body = useMemo(
    () => ({
      baseURL: settings.baseURL,
      apiKey: settings.apiKey,
      model: settings.model,
      systemPrompt: settings.systemPrompt,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
    }),
    [settings.baseURL, settings.apiKey, settings.model, settings.systemPrompt, settings.temperature, settings.maxTokens]
  );

  const { messages, input, setInput, handleSubmit, isLoading, stop, setMessages, error, reload } = useChat({
    id: conversationId ?? "default",
    api: "/api/chat",
    body,
  });

  // مرجع مستقر لدالة الإيقاف لمنع تسرب ستريم محادثة قديمة إلى الجديدة
  const stopRef = useRef(stop);
  stopRef.current = stop;

  // عند تبديل المحادثة: أوقف أي توليد جارٍ، ثم حمّل رسائلها والتصق بالأسفل
  useEffect(() => {
    stopRef.current();
    setMessages(
      initialMessages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      }))
    );
    setStickToBottom(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // حفظ تلقائي في LocalStorage عند كل تغير
  const firstUserTextRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!conversationId) return;
    if (messages.length === 0) return;
    const prevById = new Map(initialMessages.map((m) => [m.id, m.createdAt]));
    const mapped: ChatMessage[] = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        // حافظ على createdAt الأصلي حتى لا تُكسر الاستعادة/الترتيب الزمني
        createdAt: prevById.get(m.id) ?? Date.now(),
      }));
    const firstUser = messages.find((m) => m.role === "user")?.content;
    if (firstUser && !firstUserTextRef.current) firstUserTextRef.current = firstUser;
    onMessagesChange(conversationId, mapped, firstUser);
  }, [messages, conversationId, onMessagesChange]);

  // صفّر مرجع أول رسالة عند تبديل المحادثة
  useEffect(() => {
    firstUserTextRef.current = undefined;
  }, [conversationId]);

  // تمرير ذكي: لا تجبر المستخدم الناظر للأعلى على النزول
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setStickToBottom(distance < 120);
  };

  useEffect(() => {
    if (stickToBottom) {
      bottomRef.current?.scrollIntoView({ behavior: isLoading ? "auto" : "smooth" });
    }
  }, [messages, isLoading, stickToBottom]);

  const send = () => {
    if (!input.trim() || isLoading) return;
    setStickToBottom(true);
    handleSubmit();
  };

  if (!conversationId) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-600 dark:text-zinc-400 text-sm">
        اختر محادثة أو ابدأ واحدة جديدة
      </div>
    );
  }

  if (compareMode) {
    return (
      <div className="flex-1 flex flex-col min-w-0 h-full">
        <div className="px-4 pt-3 max-w-4xl mx-auto w-full" dir="rtl">
          <button
            onClick={() => setCompareMode(false)}
            aria-pressed={true}
            className="text-xs px-3 py-1.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-black"
          >
            ⚖️ وضع المقارنة مفعّل — عودة للدردشة
          </button>
        </div>
        <CompareView settings={settings} />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full">
      <div className="px-4 pt-3 max-w-3xl mx-auto w-full flex items-center gap-2" dir="rtl">
        <button
          onClick={() => setCompareMode(true)}
          aria-pressed={false}
          title="أرسل نفس السؤال لموديلين وقارن الردين"
          className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5"
        >
          ⚖️ مقارنة موديلين
        </button>
        {messages.length > 0 && (
          <>
            <button
              onClick={() => exportConversationMD(messages.map((m) => ({ role: m.role, content: m.content })))}
              title="تنزيل المحادثة كملف Markdown"
              aria-label="تصدير المحادثة Markdown"
              className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5"
            >
              ⬇️ MD
            </button>
            <button
              onClick={() => exportConversationJSON(conversationId, messages.map((m) => ({ role: m.role, content: m.content })))}
              title="تنزيل المحادثة كملف JSON"
              aria-label="تصدير المحادثة JSON"
              className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5"
            >
              ⬇️ JSON
            </button>
          </>
        )}
      </div>
      {/* الرسائل */}
      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.length === 0 && !error && (
            <div className="text-center mt-16 space-y-4" dir="rtl">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-600 flex items-center justify-center text-white">
                <Sparkles size={26} />
              </div>
              <h1 className="text-2xl font-bold">أهلاً بك! كيف أقدر أساعدك اليوم؟</h1>
              <p className="text-sm text-zinc-500 max-w-md mx-auto leading-6">
                اكتب سؤالك بالأسفل. يمكنك تغيير الموديل أو الوكيل (OpenRouter / Ollama / n8n / Flowise)
                من زر الإعدادات في الشريط الجانبي.
              </p>
              <div className="grid sm:grid-cols-2 gap-2 max-w-lg mx-auto text-start">
                {DEFAULT_CARDS.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => setInput(s.prompt)}
                    className="text-[13px] text-start border border-zinc-300 dark:border-white/15 rounded-xl px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
                  >
                    {s.label}
                  </button>
                ))}
                {customPrompts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-stretch gap-1 text-[13px] border border-emerald-500/40 dark:border-emerald-500/30 rounded-xl overflow-hidden"
                  >
                    <button
                      onClick={() => setInput(p.prompt)}
                      className="flex-1 text-start px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
                      title={p.prompt}
                    >
                      ⭐ {p.label}
                    </button>
                    <button
                      onClick={() => setCustomPrompts(removePrompt(p.id))}
                      aria-label={`حذف البرومبت: ${p.label}`}
                      title="حذف"
                      className="px-2 text-zinc-500 hover:text-red-500"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              {input.trim() && (
                <button
                  onClick={() => {
                    const label = window.prompt("اسم البطاقة (يظهر في الزر):", input.trim().slice(0, 30)) ?? "";
                    if (!label && label !== "") return;
                    setCustomPrompts(addPrompt(label || input.trim().slice(0, 30), input.trim()));
                  }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/5"
                >
                  ⭐ حفظ ما في الحقل كبطاقة
                </button>
              )}
            </div>
          )}

          {messages.map((m, i) => (
            <MessageBubble
              key={m.id}
              message={{ id: m.id, role: m.role as "user" | "assistant", content: m.content }}
              isStreaming={isLoading && i === messages.length - 1 && m.role === "assistant"}
              onRegenerate={m.role === "assistant" && !isLoading ? () => reload() : undefined}
              onEditUser={
                m.role === "user" && !isLoading
                  ? (id, newContent) => {
                      const clean = newContent.trim();
                      if (!clean) return;
                      // عدّل رسالة المستخدم واحذف كل ما بعدها ثم أعد التوليد فعلياً
                      setMessages((prev) => {
                        const idx = prev.findIndex((x) => x.id === id);
                        if (idx < 0) return prev;
                        return [
                          ...prev.slice(0, idx),
                          { ...prev[idx], content: clean },
                        ];
                      });
                      // reload يقرأ الحالة بعد تحديثها — نؤجله نبضة
                      setTimeout(() => reload(), 0);
                    }
                  : undefined
              }
            />
          ))}

          {error && (() => {
            // useChat قد يعيد JSON نصي {"error":"..."} — استخرج الرسالة العربية منه
            const raw = error.message || "حدث خطأ من المزود.";
            // سجل التشخيص في console — بدون المفتاح أبداً
            if (typeof window !== "undefined") {
              console.error("[chat] request failed:", { model: settings.model, baseURL: settings.baseURL, message: raw.slice(0, 500) });
            }
            const m = /"error"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(raw);
            let friendly = raw;
            if (m) {
              try { friendly = JSON.parse(`"${m[1]}"`); } catch { friendly = m[1]; }
            }
            return (
            <div
              dir="rtl"
              className="flex items-start gap-2.5 text-[13px] rounded-xl px-4 py-3 border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300"
            >
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <div className="flex-1 leading-6">
                <p className="font-semibold mb-0.5">تعذر إتمام الرد</p>
                <p className="break-words">{friendly}</p>
                <button
                  onClick={() => reload()}
                  aria-label="إعادة المحاولة — إعادة إرسال نفس الرسالة"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white transition"
                >
                  <RotateCcw size={13} />
                  إعادة المحاولة
                </button>
              </div>
            </div>
            );
          })()}

          {isLoading && (
            <button
              onClick={stop}
              aria-label="إيقاف التوليد"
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
        <ChatInput
          value={input}
          onChange={setInput}
          onSend={send}
          onStop={stop}
          isLoading={isLoading}
          model={settings.model}
          systemTokens={estimateTokens(settings.systemPrompt ?? "")}
        />
      </div>
    </div>
  );
}
