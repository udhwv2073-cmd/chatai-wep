"use client";

import { useMemo, useState } from "react";
import { useChat } from "ai/react";
import { Send, Square } from "lucide-react";
import MessageBubble from "./MessageBubble";
import { AgentSettings } from "@/lib/types";
import { connectionFor } from "@/lib/providers";
import ModelPicker from "./ModelPicker";
import { estimateTokens } from "@/lib/tokens";
import { logUsage, resolveCostUSD } from "@/lib/usage";
import { parseChatError } from "@/lib/chat-error";

interface Props {
  settings: AgentSettings;
  onSave?: (msgs: { role: "user" | "assistant"; content: string }[]) => void;
  /** كل عمود يختار مزوداً وموديلاً مستقلاً */
  onSettingsChange?: (next: AgentSettings) => void;
  onOpenSettings?: () => void;
}

interface Column {
  providerId: string;
  model: string;
}

export default function CompareView({ settings, onSave, onSettingsChange, onOpenSettings }: Props) {
  const [colA, setColA] = useState<Column>({ providerId: settings.activeProviderId, model: settings.model });
  const [colB, setColB] = useState<Column>({ providerId: settings.activeProviderId, model: settings.model });
  const [prompt, setPrompt] = useState("");

  const connA = connectionFor(settings, colA.providerId, colA.model);
  const connB = connectionFor(settings, colB.providerId, colB.model);

  const bodyA = useMemo(
    () => ({
      baseURL: connA.baseURL,
      apiKey: connA.apiKey,
      model: connA.model,
      systemPrompt: settings.systemPrompt,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
    }),
    [connA.baseURL, connA.apiKey, connA.model, settings.systemPrompt, settings.temperature, settings.maxTokens]
  );

  const bodyB = useMemo(
    () => ({
      baseURL: connB.baseURL,
      apiKey: connB.apiKey,
      model: connB.model,
      systemPrompt: settings.systemPrompt,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
    }),
    [connB.baseURL, connB.apiKey, connB.model, settings.systemPrompt, settings.temperature, settings.maxTokens]
  );

  const t0A = { current: 0 };
  const t0B = { current: 0 };
  const chatA = useChat({
    id: "compare-a",
    api: "/api/chat",
    body: bodyA,
    experimental_throttle: 50,
    onFinish: (msg, { usage }) => {
      const pt = usage?.promptTokens ?? estimateTokens(msg.content);
      const ct = usage?.completionTokens ?? 0;
      logUsage({ kind: "compare", providerId: colA.providerId, model: colA.model, promptTokens: pt, completionTokens: ct, costUSD: resolveCostUSD(pt, ct, colA.model, settings.providers[colA.providerId]?.pricing), latencyMs: t0A.current ? Date.now() - t0A.current : 0, ok: true });
      t0A.current = 0;
    },
  });

  const chatB = useChat({
    id: "compare-b",
    api: "/api/chat",
    body: bodyB,
    experimental_throttle: 50,
    onFinish: (msg, { usage }) => {
      const pt = usage?.promptTokens ?? estimateTokens(msg.content);
      const ct = usage?.completionTokens ?? 0;
      logUsage({ kind: "compare", providerId: colB.providerId, model: colB.model, promptTokens: pt, completionTokens: ct, costUSD: resolveCostUSD(pt, ct, colB.model, settings.providers[colB.providerId]?.pricing), latencyMs: t0B.current ? Date.now() - t0B.current : 0, ok: true });
      t0B.current = 0;
    },
  });

  const loading = chatA.isLoading || chatB.isLoading;

  const send = () => {
    const clean = prompt.trim();
    t0A.current = Date.now();
    t0B.current = Date.now();
    if (!clean || loading) return;
    setPrompt("");
    void chatA.append({ role: "user", content: clean });
    void chatB.append({ role: "user", content: clean });
  };

  const stopAll = () => {
    chatA.stop();
    chatB.stop();
  };

  const saveComparison = () => {
    if (!onSave) return;
    const out: { role: "user" | "assistant"; content: string }[] = [];
    const maxLen = Math.max(chatA.messages.length, chatB.messages.length);
    for (let i = 0; i < maxLen; i++) {
      const a = chatA.messages[i];
      const b = chatB.messages[i];
      if (a) out.push({ role: a.role as "user" | "assistant", content: a.content });
      if (b && b.role === "assistant") {
        out.push({ role: "assistant", content: `**الموديل ب (${connB.model}):**\n\n${b.content}` });
      } else if (b && b.role === "user" && (!a || a.role !== "user")) {
        out.push({ role: "user", content: b.content });
      }
    }
    onSave(out);
  };

  const hasResult = chatA.messages.some((m) => m.role === "assistant") || chatB.messages.some((m) => m.role === "assistant");

  const copyColumn = async (chat: typeof chatA) => {
    const text = chat.messages.map((m) => (m.role === "user" ? `السؤال: ${m.content}` : m.content)).join("\n\n---\n\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  const renderColumn = (
    title: string,
    col: Column,
    setCol: (v: Column) => void,
    chat: typeof chatA
  ) => (
    <div className="flex-1 min-w-0 flex flex-col rounded-2xl border border-zinc-300 dark:border-white/15 overflow-hidden">
      <div className="p-2 border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="block text-[11px] text-zinc-600 dark:text-zinc-400">{title}</label>
          {chat.messages.length > 0 && (
            <button
              onClick={() => copyColumn(chat)}
              title="نسخ ردود هذا العمود"
              aria-label={`نسخ ردود ${title}`}
              className="text-[11px] px-2 py-1 rounded-md border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10"
            >
              📋 نسخ العمود
            </button>
          )}
        </div>
        <ModelPicker
          settings={settings}
          providerId={col.providerId}
          model={col.model}
          onSelect={(providerId, model) => setCol({ providerId, model })}
          onAddProvider={() => onOpenSettings?.()}
          onSettingsChange={onSettingsChange}
          disabled={loading}
        />
      </div>
                        <div className="flex-1 overflow-y-auto p-3 space-y-4 min-h-[200px] max-h-[50vh]">
        {chat.messages.length === 0 && !chat.error && (
          <p className="text-xs text-zinc-500 text-center mt-6">بانتظار أول سؤال…</p>
        )}
        {chat.messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={{ id: m.id, role: m.role as "user" | "assistant", content: m.content }}
            onRegenerate={m.role === "assistant" && !loading ? () => chat.reload() : undefined}
          />
        ))}
        {chat.error && (
          <p className="text-xs text-red-600 dark:text-red-400 leading-6" dir="rtl">
            {parseChatError(chat.error.message).message}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full" dir="rtl">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-4 space-y-3">
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-6">
            نفس السؤال يُرسل للموديلين معاً — اختر لكل عمود مزوده وموديله. مفيد لاختيار الأفضل قبل التثبيت.
          </p>
          <div className="flex flex-col md:flex-row gap-3">
            {renderColumn("الموديل أ", colA, setColA, chatA)}
            {renderColumn("الموديل ب", colB, setColB, chatB)}
          </div>
          {hasResult && (
            <div className="flex flex-wrap gap-2">
              {onSave && (
                <button
                  onClick={saveComparison}
                  className="text-xs font-semibold px-3 py-1.5 rounded-full border border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                >
                  💾 حفظ المقارنة كمحادثة
                </button>
              )}
              <button
                onClick={() => {
                  const lines: string[] = [];
                  const maxLen = Math.max(chatA.messages.length, chatB.messages.length);
                  for (let i = 0; i < maxLen; i++) {
                    const a = chatA.messages[i];
                    const b = chatB.messages[i];
                    if (a) lines.push(a.role === "user" ? `## 🙋 السؤال\n\n${a.content}` : `## 🅰️ ${connA.model || "الموديل أ"}\n\n${a.content}`);
                    if (b && b.role === "assistant") lines.push(`## 🅱️ ${connB.model || "الموديل ب"}\n\n${b.content}`);
                  }
                  const blob = new Blob([`# مقارنة موديلين\n\n${lines.join("\n\n---\n\n")}\n`], { type: "text/markdown;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = `compare-${new Date().toISOString().slice(0, 10)}.md`;
                  document.body.appendChild(link);
                  link.click();
                  link.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5"
              >
                ⬇️ تصدير المقارنة MD
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="p-4 pt-1">
        <div className="w-full max-w-4xl mx-auto">
          <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#2f2f2f] shadow-sm p-2 ps-4">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              placeholder="اكتب سؤال المقارنة… (Enter للإرسال)"
              aria-label="سؤال المقارنة للموديلين"
              className="flex-1 bg-transparent resize-none outline-none text-[15px] leading-6 max-h-[200px] py-2 placeholder:text-zinc-500"
              dir="rtl"
            />
            {loading ? (
              <button
                onClick={stopAll}
                aria-label="إيقاف الموديلين"
                className="shrink-0 w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center hover:opacity-80"
              >
                <Square size={15} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={send}
                disabled={!prompt.trim()}
                aria-label="إرسال للموديلين"
                className="shrink-0 w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center hover:opacity-80 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
