"use client";

import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        // fallback للجوال / HTTP بدون clipboard API
        const ta = document.createElement("textarea");
        ta.value = code;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // تجاهل
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-zinc-300 dark:border-white/10" dir="ltr">
      <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-200 dark:bg-white/5 text-xs">
        <span className="font-mono text-zinc-600 dark:text-zinc-400">{language || "code"}</span>
        <button
          onClick={copy}
          aria-label={copied ? "تم نسخ الكود" : "نسخ كتلة الكود"}
          className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-300"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "تم النسخ" : "نسخ"}
        </button>
      </div>
      <pre className="overflow-x-auto bg-[#0d0d0d] text-zinc-100 p-4 text-[13px] leading-6 font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function Markdown({ content, isStreaming }: { content: string; isStreaming?: boolean }) {
  return (
    <div className={`markdown-body ${isStreaming ? "typing-caret" : ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }: { children?: ReactNode }) {
            return <>{children}</>;
          },
          code(props: { className?: string; children?: ReactNode }) {
            const { className, children } = props;
            const text = String(children ?? "").replace(/\n$/, "");
            const isBlock = className?.includes("language-") || text.includes("\n");
            if (!isBlock) {
              return (
                <code className="bg-zinc-200/70 dark:bg-white/10 px-1.5 py-0.5 rounded text-[13px] font-mono" dir="auto">
                  {children}
                </code>
              );
            }
            const language = className?.replace("language-", "") ?? "";
            return <CodeBlock code={text} language={language} />;
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3 rounded-xl border border-zinc-300 dark:border-zinc-700">
                <table className="w-full text-sm border-collapse">{children}</table>
              </div>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
