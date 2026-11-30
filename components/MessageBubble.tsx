"use client";

import { Bot, User } from "lucide-react";
import Markdown from "./Markdown";
import { isArabic, cn } from "@/lib/utils";

export interface UIMessage {
  id: string;
  role: "user" | "assistant" | "system" | "data";
  content: string;
}

export default function MessageBubble({ message, isStreaming }: { message: UIMessage; isStreaming?: boolean }) {
  const isUser = message.role === "user";
  const rtl = isArabic(message.content);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className="max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-2.5 bg-zinc-200 dark:bg-white/10"
          dir={rtl ? "rtl" : "ltr"}
        >
          <div className="whitespace-pre-wrap text-[15px] leading-7">{message.content}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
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
      </div>
    </div>
  );
}

export function UserIcon() {
  return (
    <div className="shrink-0 w-8 h-8 rounded-full bg-zinc-500 flex items-center justify-center text-white">
      <User size={16} />
    </div>
  );
}
