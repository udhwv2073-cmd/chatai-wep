"use client";

import { useEffect, useState } from "react";
import { X, KeyRound, Link2, Bot, SlidersHorizontal } from "lucide-react";
import { AgentSettings } from "@/lib/types";

interface Props {
  open: boolean;
  initial: AgentSettings;
  onClose: () => void;
  onSave: (s: AgentSettings) => void;
}

const PRESETS: { label: string; baseURL: string; model: string }[] = [
  { label: "OpenAI", baseURL: "https://api.openai.com/v1", model: "gpt-4o" },
  { label: "OpenRouter", baseURL: "https://openrouter.ai/api/v1", model: "openai/gpt-4o" },
  { label: "Ollama (محلي)", baseURL: "http://localhost:11434/v1", model: "llama3.1" },
  { label: "n8n / Flowise", baseURL: "https://your-agent-url/api/v1", model: "agent" },
];

export default function SettingsModal({ open, initial, onClose, onSave }: Props) {
  const [form, setForm] = useState<AgentSettings>(initial);

  useEffect(() => {
    if (open) setForm(initial);
  }, [open, initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = (k: keyof AgentSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#2f2f2f] shadow-2xl border border-zinc-200 dark:border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-white/10">
          <div className="flex items-center gap-2 font-semibold">
            <SlidersHorizontal size={18} />
            إعدادات الربط (API & Agents)
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">إعدادات جاهزة:</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setForm((f) => ({ ...f, baseURL: p.baseURL, model: p.model }))}
                  className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <Link2 size={15} className="text-zinc-500" /> Base URL
            </span>
            <input
              value={form.baseURL}
              onChange={set("baseURL")}
              placeholder="https://api.openai.com/v1"
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-zinc-500 mt-1 block">
              ضع هنا رابط أي وكيل متوافق مع OpenAI: OpenRouter / Ollama / n8n / Flowise / LiteLLM
            </span>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <KeyRound size={15} className="text-zinc-500" /> API Key
            </span>
            <input
              type="password"
              value={form.apiKey}
              onChange={set("apiKey")}
              placeholder="sk-..."
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-zinc-500 mt-1 block">
              يُحفظ في متصفحك فقط (LocalStorage) ويُرسل عبر الـ Backend إلى المزود.
            </span>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-sm font-medium mb-1.5">
              <Bot size={15} className="text-zinc-500" /> Model Name
            </span>
            <input
              value={form.model}
              onChange={set("model")}
              placeholder="gpt-4o"
              dir="ltr"
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium mb-1.5 block">System Prompt (شخصية الوكيل)</span>
            <textarea
              value={form.systemPrompt}
              onChange={set("systemPrompt")}
              rows={3}
              placeholder="You are a helpful AI assistant..."
              className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
            />
          </label>
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-zinc-200 dark:border-white/10">
          <button
            onClick={() => {
              onSave(form);
              onClose();
            }}
            className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 transition"
          >
            حفظ الإعدادات
          </button>
          <button
            onClick={onClose}
            className="px-5 rounded-xl border border-zinc-300 dark:border-white/15 text-sm hover:bg-zinc-100 dark:hover:bg-white/10 transition"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
