"use client";

import { memo, useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import xml from "highlight.js/lib/languages/xml";
import cssLang from "highlight.js/lib/languages/css";
import markdown from "highlight.js/lib/languages/markdown";
import yaml from "highlight.js/lib/languages/yaml";
import sql from "highlight.js/lib/languages/sql";
import java from "highlight.js/lib/languages/java";
import diff from "highlight.js/lib/languages/diff";

// تسجيل خفيف: النواة + 12 لغة شائعة فقط — أخف بكثير من الحزمة الكاملة.
// أي لغة غير مسجلة تُعرض كنص خام دون كسر.
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("python", python);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("json", json);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("css", cssLang);
hljs.registerLanguage("markdown", markdown);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("java", java);
hljs.registerLanguage("diff", diff);

const LANG_ALIAS: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  pyi: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  terminal: "bash",
  console: "bash",
  yml: "yaml",
  md: "markdown",
  html: "xml",
  vue: "xml",
  svelte: "xml",
  plaintext: "",
  text: "",
  txt: "",
};

const CodeBlock = memo(function CodeBlock({
  code,
  language,
  plain,
}: {
  code: string;
  language: string;
  plain?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  // يُحسب التلوين مرة واحدة لكل نسخة نص (memo يمنع إعادة الحساب مع كل render)،
  // وأثناء البث يُعرض النص خاماً حتى لا يبطئ التوكنز — يُلوَّن عند اكتمال الرد.
  const html = useMemo(() => {
    if (plain) return null;
    const name = (language || "").toLowerCase();
    const resolved = LANG_ALIAS[name] ?? name;
    try {
      if (resolved && hljs.getLanguage(resolved)) {
        return hljs.highlight(code, { language: resolved }).value;
      }
    } catch {
      // تجاهل — يُعرض النص خاماً
    }
    return null;
  }, [code, language, plain]);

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
      <pre className="overflow-x-auto bg-zinc-100 text-zinc-900 dark:bg-[#0d0d0d] dark:text-zinc-100 p-4 text-[13px] leading-6 font-mono">
        {html ? (
          <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code>{code}</code>
        )}
      </pre>
    </div>
  );
});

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
            // أثناء البث: نص خام (plain) حتى لا يبطئ التوكنز — يُلوَّن عند الاكتمال
            return <CodeBlock code={text} language={language} plain={isStreaming} />;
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
