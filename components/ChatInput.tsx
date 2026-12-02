"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, Square } from "lucide-react";
import { estimateCostUSD, estimateTokens, formatCost } from "@/lib/tokens";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  isLoading: boolean;
  model?: string;
  systemTokens?: number;
}

export default function ChatInput({ value, onChange, onSend, onStop, isLoading, model, systemTokens }: Props) {
  const inputTokens = estimateTokens(value);
  const totalTokens = inputTokens + (systemTokens ?? 0);
  const cost = model ? estimateCostUSD(totalTokens, model) : null;
  const ref = useRef<HTMLTextAreaElement>(null);

  // تمدد تلقائي مع النص
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter للإرسال — Shift+Enter لسطر جديد
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (value.trim() && !isLoading) onSend();
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#2f2f2f] shadow-sm p-2 ps-4">
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="اسأل أي شيء… (Enter للإرسال — Shift+Enter لسطر جديد)"
          className="flex-1 bg-transparent resize-none outline-none text-[15px] leading-6 max-h-[200px] py-2 placeholder:text-zinc-500"
          dir="auto"
        />
        {isLoading ? (
          <button
            onClick={onStop}
            aria-label="إيقاف التوليد"
            className="shrink-0 w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center hover:opacity-80"
            title="إيقاف التوليد"
          >
            <Square size={15} fill="currentColor" />
          </button>
        ) : (
          <button
            onClick={onSend}
            disabled={!value.trim()}
            aria-label="إرسال الرسالة"
            className="shrink-0 w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center hover:opacity-80 disabled:opacity-30 disabled:cursor-not-allowed"
            title="إرسال"
          >
            <ArrowUp size={17} />
          </button>
        )}
      </div>
      <div className="flex items-center justify-between mt-2 gap-2">
        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
          قد يرتكب الذكاء الاصطناعي أخطاء — تحقق من المعلومات المهمة.
        </p>
        {model ? (
          <p
            className="text-[11px] text-zinc-600 dark:text-zinc-400 shrink-0"
            aria-live="polite"
            title="تقدير تقريبي — العربية ~2.2 حرف/توكن"
          >
            ~{totalTokens} توكن • {formatCost(cost)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
