"use client";

import { useState } from "react";
import { Bot, Check, Copy, Pencil, RotateCw, ThumbsUp, ThumbsDown } from "lucide-react";
import Markdown from "./Markdown";
import { isArabic, cn } from "@/lib/utils";
import { getFeedback, setFeedback, type FeedbackValue } from "@/lib/feedback";
import type { MessageAttachment } from "@/lib/types";

export interface UIMessage {
  id: string;
  role: "user" | "assistant" | "system" | "data";
  content: string;
  attachments?: MessageAttachment[];
}

interface Props {
  message: UIMessage;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onEditUser?: (id: string, newContent: string) => void;
  /** تمييز الرسالة أثناء التنقل في نتائج البحث داخل المحادثة */
  highlighted?: boolean;
}

function Attachments({ items }: { items?: MessageAttachment[] }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-wrap gap-2 mb-2">
      {items.map((a, i) =>
        a.url ? (
          <a
            key={`${a.name}-${i}`}
            href={a.url}
            target="_blank"
            rel="noreferrer noopener"
            title={a.name}
            className="block rounded-lg overflow-hidden border border-zinc-300 dark:border-white/15 hover:opacity-90"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.url} alt={a.name} className="h-28 w-28 object-cover" />
          </a>
        ) : (
          <span
            key={`${a.name}-${i}`}
            title={a.text ? `${a.name}\n\n${a.text.slice(0, 500)}` : a.name}
            className="inline-flex items-center gap-1.5 text-xs max-w-[220px] truncate rounded-lg border border-zinc-300 dark:border-white/15 bg-zinc-50 dark:bg-white/5 px-2.5 py-1.5"
            dir="auto"
          >
            📄 <span className="truncate font-medium">{a.name}</span>
          </span>
        )
      )}
    </div>
  );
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

export default function MessageBubble({ message, isStreaming, onRegenerate, onEditUser, highlighted }: Props) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [feedback, setFeedbackState] = useState<FeedbackValue | null>(() => getFeedback(message.id));

  const vote = (v: FeedbackValue) => {
    const next = feedback === v ? null : v;
    setFeedbackState(next);
    setFeedback(message.id, next);
  };
  const isUser = message.role === "user";
  // الفارغ (أثناء انتظار الرد) يُعامل كعربي حتى تظهر نقاط الانتظار
  // بجانب أيقونة البوت (يمين) في نفس موضع بداية نص الرد
  const dirText = editing ? draft : message.content;
  const rtl = dirText ? isArabic(dirText) : true;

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
          className={cn(
            "relative max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-2.5 bg-zinc-200 dark:bg-white/10 transition",
            highlighted && "ring-2 ring-amber-400 bg-amber-100 dark:bg-amber-500/20"
          )}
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
              <Attachments items={message.attachments} />
              <div className="whitespace-pre-wrap text-[15px] leading-7">{message.content}</div>
            </>
          )}
          {/* شريط عائم خارج الفقاعة — لا يحجز مساحة داخلها، فيبقى ارتفاعها على قدر النص فقط */}
          {!editing && (
            <div className="absolute top-full mt-1 end-0 z-10 flex gap-0.5 rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#2f2f2f] shadow-sm px-0.5 py-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition">
              <button
                onClick={handleCopy}
                aria-label={copied ? "تم نسخ رسالتك" : "نسخ رسالتك"}
                title="نسخ"
                className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
              {onEditUser && (
                <button
                  onClick={() => {
                    setDraft(message.content);
                    setEditing(true);
                  }}
                  aria-label="تعديل رسالتك"
                  title="تعديل"
                  className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
                >
                  <Pencil size={12} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex gap-3 group rounded-xl transition", highlighted && "bg-amber-100/60 dark:bg-amber-500/10 px-2 py-1")}>
      <div className="shrink-0 w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white mt-1">
        <Bot size={17} />
      </div>
      <div className={cn("flex-1 min-w-0 pt-1")} dir={rtl ? "rtl" : "ltr"}>
        <Attachments items={message.attachments} />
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
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-md min-h-8 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "تم النسخ" : "نسخ"}
            </button>
            {onRegenerate && (
              <button
                onClick={onRegenerate}
                aria-label="إعادة توليد الرد"
                title="إعادة توليد"
                className="flex items-center gap-1 text-xs px-2 py-1 rounded-md min-h-8 hover:bg-zinc-200 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-400"
              >
                <RotateCw size={13} />
                إعادة توليد
              </button>
            )}
            <span className="inline-flex items-center gap-0.5 ms-1" role="group" aria-label="قيّم الرد">
              <button
                onClick={() => vote(1)}
                aria-label="رد مفيد"
                aria-pressed={feedback === 1}
                title="مفيد 👍"
                className={cn(
                  "min-w-8 min-h-8 flex items-center justify-center rounded-md hover:bg-zinc-200 dark:hover:bg-white/10",
                  feedback === 1 ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-500 dark:text-zinc-400"
                )}
              >
                <ThumbsUp size={13} fill={feedback === 1 ? "currentColor" : "none"} />
              </button>
              <button
                onClick={() => vote(-1)}
                aria-label="رد غير مفيد"
                aria-pressed={feedback === -1}
                title="غير مفيد 👎"
                className={cn(
                  "min-w-8 min-h-8 flex items-center justify-center rounded-md hover:bg-zinc-200 dark:hover:bg-white/10",
                  feedback === -1 ? "text-red-600 dark:text-red-400" : "text-zinc-500 dark:text-zinc-400"
                )}
              >
                <ThumbsDown size={13} fill={feedback === -1 ? "currentColor" : "none"} />
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function UserIcon() {
  return null;
}
