"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, ImagePlus, Square, X } from "lucide-react";
import { estimateCostUSD, estimateTokens, formatCost } from "@/lib/tokens";
import type { AgentSettings, MessageAttachment } from "@/lib/types";
import ModelPicker from "./ModelPicker";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  isLoading: boolean;
  model?: string;
  systemTokens?: number;
  /** مجموع توكنز المحادثة كاملة (يُعرض بدل توكنز الحقل فقط) */
  conversationTokens?: number;
  attachments?: MessageAttachment[];
  onAddFiles?: (files: FileList) => void;
  onRemoveAttachment?: (index: number) => void;
  attachmentError?: string;
  /** الإعدادات + منتقي الموديل بجانب زر الصور */
  settings?: AgentSettings;
  onSelectModel?: (providerId: string, model: string) => void;
  onOpenSettings?: () => void;
  onSettingsChange?: (next: AgentSettings) => void;
}

export default function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isLoading,
  model,
  systemTokens,
  conversationTokens,
  attachments = [],
  onAddFiles,
  onRemoveAttachment,
  attachmentError,
  settings,
  onSelectModel,
  onOpenSettings,
  onSettingsChange,
}: Props) {
  const inputTokens = estimateTokens(value);
  const totalTokens = inputTokens + (systemTokens ?? 0);
  // يُعرض مجموع المحادثة كاملة عند توفره (يُحدَّث بعد كل رد عبر usage)، وإلا توكنز الحقل
  const shownTokens = conversationTokens ?? totalTokens;
  const cost = model ? estimateCostUSD(shownTokens, model) : null;
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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
      if ((value.trim() || attachments.length > 0) && !isLoading) onSend();
    }
  };

  const canSend = (value.trim() || attachments.length > 0) && !isLoading;

  return (
    <div className="w-full max-w-3xl mx-auto">
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 px-1">
          {attachments.map((a, i) => (
            <div
              key={`${a.name}-${i}`}
              className="relative group rounded-xl overflow-hidden border border-zinc-300 dark:border-white/15 flex items-center"
              title={a.name}
            >
              {a.url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={a.url} alt={a.name} className="h-16 w-16 object-cover" />
              ) : (
                <span className="h-16 px-3 flex items-center gap-1.5 text-xs max-w-[180px] truncate bg-zinc-50 dark:bg-white/5" dir="auto">
                  📄 <span className="truncate">{a.name}</span>
                </span>
              )}
              <button
                onClick={() => onRemoveAttachment?.(i)}
                aria-label={`إزالة المرفق ${a.name}`}
                title="إزالة"
                className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      {attachmentError && (
        <p className="text-[11px] text-red-600 dark:text-red-400 mb-1.5 px-1" role="alert">
          {attachmentError}
        </p>
      )}
      <div className="flex items-end gap-1 rounded-2xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#2f2f2f] shadow-sm p-2 ps-2">
        {onAddFiles && (
          <>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={isLoading}
              aria-label="إرفاق صورة أو ملف نصي"
              title="إرفاق صورة أو ملف نصي (.txt/.md/.json/.csv)"
              className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ImagePlus size={18} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.txt,.md,.markdown,.json,.csv,.log,.js,.ts,.py"
              multiple
              className="hidden"
              aria-label="اختر صوراً أو ملفات نصية لإرفاقها"
              onChange={(e) => {
                if (e.target.files?.length) onAddFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </>
        )}
        {settings && onSelectModel && onOpenSettings && (
          <ModelPicker
            settings={settings}
            providerId={settings.activeProviderId}
            model={settings.model}
            onSelect={onSelectModel}
            onAddProvider={onOpenSettings}
            onSettingsChange={onSettingsChange}
            disabled={isLoading}
          />
        )}
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="اسأل أي شيء… (Enter للإرسال — Shift+Enter لسطر جديد)"
          aria-label="نص الرسالة"
          className="flex-1 bg-transparent resize-none outline-none text-[15px] leading-6 max-h-[200px] py-2 px-1 placeholder:text-zinc-500"
          dir="rtl"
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
            disabled={!canSend}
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
            title="مجموع توكنز المحادثة: المكتوب تقديراً + المولّد من usage الحقيقي — العربية ~2.2 حرف/توكن"
          >
            ~{shownTokens} توكن • {formatCost(cost)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
