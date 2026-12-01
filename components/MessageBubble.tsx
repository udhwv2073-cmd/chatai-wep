"use client";

import { useState } from "react";
import { Bot, Check, Copy, Pencil, RotateCw } from "lucide-react";
import Markdown from "./Markdown";
import { isArabic, cn } from "@/lib/utils";

export interface UIMessage {
  id: string;
  role: "user" | "assistant" | "system" | "data";
  content: string;
}

interface Props {
  message: UIMessage;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onEditUser?: (id: string, newContent: string) => void;
}

async function copyText(t: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(t);
    } else {
      const ta = document.createElement("textarea");
      ta.value = t;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    return true;
  } catch {
    return false;
  }
}

export default function MessageBubble({ message, isStreaming, onRegenerate, onEditUser }: Props) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const isUser = message.role === "user";
  const rtl = isArabic(editing ? draft : message.content);

  const handleCopy = async () => {
    if (await copyText(message.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end group">
        <div
          className="max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-2.5 bg-zinc-200 dark:bg-white/10"
          dir={rtl ? "rtl" : "ltr"}
        >
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                autoFocus
                aria-label="تعديل رسالتك"
                className="w-full bg-transparent resize-y outline-none text-[15px] leading-7 border border-zinc-300 dark:border-white/20 rounded-lg p-2"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    onEditUser?.(message.id, draft);
                    setEditing(false);
                  }}
                  disabled={!draft.trim()}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white disabled:opacity-40"
                >
                  حفظ
                </button>
                <button
                  onClick={() => {
                    setDraft(message.content);
                    setEditing(false);
                  }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-white/20"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="whitespace-pre-wrap text-[15px] leading-7">{message.content}</div>
              <div className="flex gap-1 mt-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition">
                <button
                  onClick={handleCopy}
                  aria-label={copied ? "تم نسخ رسالتك" : "نسخ رسالتك"}
                  title="نسخ"
                  className="p-1.5 rounded-md hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                </button>
                {onEditUser && (
                  <button
                    onClick={() => {
                      setDraft(message.content);
                      setEditing(true);
                    }}
                    aria-label="تعديل رسالتك"
                    title="تعديل"
                    className="p-1.5 rounded-md hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 group">
      <div className="shrink-0 w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white mt-1">
        <Bot size={17} />
      </div>
      <div className={cn("flex-1 min-w-0 pt-1")} dir={rtl ? "rtl" : "ltr"}>
        {message.content ? (
          <Markdown content={message.content} isStreaming={isStreaming} />
        ) : (
          <span className="inline-flex gap-1 items-center py-2" aria-label="يكتب…">
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce" />
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce [animation-delay:0.15s]" />
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce [animation-delay:0.3s]" />
          </span>
        )}
        {message.content && !isStreaming && (
          <div className="flex gap-1 mt-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition">
            <button
              onClick={handleCopy}
              aria-label={copied ? "تم نسخ الرد" : "نسخ الرد"}
              title="نسخ"
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-md hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "تم النسخ" : "نسخ"}
            </button>
            {onRegenerate && (
              <button
                onClick={onRegenerate}
                aria-label="إعادة توليد الرد"
                title="إعادة توليد"
                className="flex items-center gap-1 text-xs px-2 py-1 rounded-md hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
              >
                <RotateCw size={13} />
                إعادة توليد
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function UserIcon() {
  return null;
}
