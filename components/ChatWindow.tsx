"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "ai/react";
import { Sparkles, Square, AlertTriangle, RotateCcw, Search, ChevronUp, ChevronDown, X } from "lucide-react";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import CompareView from "./CompareView";
import { AgentSettings } from "@/lib/types";
import { ChatMessage, MessageAttachment } from "@/lib/types";
import { connectionFor, getActiveConnection, isFreeModel, providerLabel, shortModelName } from "@/lib/providers";
import { estimateTokens } from "@/lib/tokens";
import { buildAttempts, fetchWithFallback, type FallbackAttempt } from "@/lib/fallback";
import { classifyQuery, type RouterLevel } from "@/lib/router";
import { listUsage, logUsage, resolveCostUSD } from "@/lib/usage";
import { addPrompt, loadPrompts, removePrompt, type CustomPrompt } from "@/lib/prompts";
import { compressImage, readTextFile, isTextFile, MAX_ATTACHMENTS } from "@/lib/images";

interface Props {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  settings: AgentSettings;
  onMessagesChange: (conversationId: string, messages: ChatMessage[], firstUserText?: string) => void;
  /** مصدر عنوان المحادثة — يُمنع طلب التسمية التلقائية إن كان يدوياً أو مولّداً سابقاً */
  titleSource?: "fallback" | "ai" | "manual";
  /** يحفظ ردّي المقارنة كمحادثة جديدة */
  onSaveComparison?: (msgs: { role: "user" | "assistant"; content: string }[]) => void;
  /** يسمّي المحادثة تلقائياً بعد أول رد (يتجاهلها الـ hook إن أعاد المستخدم التسمية يدوياً) */
  onAutoTitle?: (conversationId: string, title: string) => void;
  /** اختيار مزود/موديل من خانة الكتابة */
  onSelectModel?: (providerId: string, model: string) => void;
  /** فتح الإعدادات على تبويب المزودين */
  onOpenSettings?: () => void;
  onSettingsChange?: (next: AgentSettings) => void;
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

export default function ChatWindow({
  conversationId,
  initialMessages,
  settings,
  onMessagesChange,
  onSaveComparison,
  onAutoTitle,
  titleSource,
  onSelectModel,
  onOpenSettings,
  onSettingsChange,
}: Props) {
  const onAutoTitleRef = useRef(onAutoTitle);
  onAutoTitleRef.current = onAutoTitle;
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [stickToBottom, setStickToBottom] = useState(true);
  const [customPrompts, setCustomPrompts] = useState<CustomPrompt[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [matchIdx, setMatchIdx] = useState(0);
  // usage الحقيقي لكل رد مساعد (من onFinish) — يُستخدم في عدّاد التوكنز
  const [usageById, setUsageById] = useState<Record<string, { prompt: number; completion: number }>>({});
  // إعدادات حديثة لسجل التشخيص دون إضافة اعتماديات لـ useEffect
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // طلب عنوان تلقائي واحد فقط لكل محادثة — Set يمنع التكرار عند العودة لمحادثة قديمة
  const titleReqSet = useRef<Set<string>>(new Set());
  // مرآة لرسائل useChat تُقرأ داخل onFinish — الحفظ المؤجل قد لا يكون قد مُلئ بعد
  const messagesRef = useRef<{ role: string; content: string }[]>([]);
  // مرآة لمصدر العنوان حتى لا يقرأ onFinish قيمة prop قديمة (stale closure)
  const titleSourceRef = useRef(titleSource);
  titleSourceRef.current = titleSource;

  useEffect(() => {
    setCustomPrompts(loadPrompts());
  }, []);

  // المرحلة 1.2/1.3: تجاوز الموجه للطلب الحالي + معلومات التحويل + الموديل الفعلي لكل رد
  const [routerOverride, setRouterOverride] = useState<{ providerId: string; model: string; level: RouterLevel } | null>(null);
  const [lastRouter, setLastRouter] = useState<{ level: RouterLevel; providerId: string; model: string } | null>(null);
  const [fallbackInfo, setFallbackInfo] = useState<{ model: string; providerId: string; reason: string } | null>(null);
  const [budgetConfirm, setBudgetConfirm] = useState<null | { providerId: string; model: string }>(null);
  const [metaById, setMetaById] = useState<Record<string, { providerId: string; model: string; fallbackNote?: string }>>({});
  const usedRef = useRef<FallbackAttempt | null>(null);
  const fellBackRef = useRef<{ reason: string } | null>(null);
  const sendStartRef = useRef<number>(0);
  const skipBudgetRef = useRef(false);
  const lastLevelRef = useRef<RouterLevel | null>(null);
  const routerOverrideRef = useRef<typeof routerOverride>(null);
  routerOverrideRef.current = routerOverride;

  const effective = routerOverride
    ? connectionFor(settings, routerOverride.providerId, routerOverride.model)
    : getActiveConnection(settings);
  const conn = effective;

  const body = useMemo(
    () => ({
      baseURL: conn.baseURL,
      apiKey: conn.apiKey,
      model: conn.model,
      systemPrompt: settings.systemPrompt,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
    }),
    [conn.baseURL, conn.apiKey, conn.model, settings.systemPrompt, settings.temperature, settings.maxTokens]
  );

  // fetch مخصص: يجرّب [الأساسي/الموجه + الاحتياطية] قبل بدء البث فقط
  const chatFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const s = settingsRef.current;
      const ov = routerOverrideRef.current;
      const attempts = buildAttempts(s, ov ? { providerId: ov.providerId, model: ov.model } : null);
      sendStartRef.current = sendStartRef.current || Date.now();
      usedRef.current = attempts[0];
      fellBackRef.current = null;
      return fetchWithFallback(attempts, s, input, init, (used, fellBack, reason) => {
        usedRef.current = used;
        fellBackRef.current = fellBack && reason ? { reason } : null;
      });
    },
    []
  );

  // عنوان تلقائي قصير (3–6 كلمات) بطلب منفصل خفيف إلى نفس الموديل بعد أول رد.
  // عند الفشل يبقى العنوان الاحتياطي (أول 40 حرفاً من السؤال). لا يعمل في وضع المقارنة.
  // ملاحظة الكلفة (1.1): طلب مساعد قصير maxTokens=30 وبدون systemPrompt المستخدم، ويُسجَّل kind:"helper".
  const requestAutoTitle = useCallback(
    async (cid: string, question: string) => {
      const q = question.trim().slice(0, 500);
      if (!q) return;
      const s = settingsRef.current;
      const c = getActiveConnection(s);
      const t0 = Date.now();
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            baseURL: c.baseURL,
            apiKey: c.apiKey,
            model: c.model,
            maxTokens: 30,
            messages: [
              {
                role: "user",
                content: `اكتب عنواناً قصيراً من 3 إلى 6 كلمات لهذا السؤال، بدون علامات تنصيص ولا نقطة في النهاية:\n\n${q}`,
              },
            ],
          }),
        });
        if (!res.ok) {
          const m = /status\s*(\d{3})/i.exec(await res.text().catch(() => ""));
          logUsage({
            conversationId: cid,
            kind: "helper",
            providerId: c.providerId,
            model: c.model,
            promptTokens: estimateTokens(q),
            completionTokens: 0,
            costUSD: null,
            latencyMs: Date.now() - t0,
            ok: false,
            errorStatus: m ? parseInt(m[1], 10) : res.status,
          });
          return;
        }
        // ردّ المسار العادي ستريم بصيغة 0:"..." — نجمع أسطره
        const text = await res.text();
        let out = "";
        for (const line of text.split("\n")) {
          const t = line.trim();
          if (t.startsWith("0:")) {
            try {
              out += JSON.parse(t.slice(2)) as string;
            } catch {
              // سطر ناقص أثناء القراءة — تجاهل
            }
          }
        }
        const clean = out
          .replace(/^["'«»“”\s]+|["'«»“”\s.:…]+$/g, "")
          .trim()
          .slice(0, 60);
        const promptT = estimateTokens(q);
        const compT = estimateTokens(out);
        logUsage({
          conversationId: cid,
          kind: "helper",
          providerId: c.providerId,
          model: c.model,
          promptTokens: promptT,
          completionTokens: compT,
          costUSD: resolveCostUSD(promptT, compT, c.model, s.providers[c.providerId]?.pricing),
          latencyMs: Date.now() - t0,
          ok: true,
        });
        if (clean) onAutoTitleRef.current?.(cid, clean);
      } catch {
        // يبقى العنوان الاحتياطي — لا نفعل شيئاً
      }
    },
    []
  );

  const { messages, input, setInput, append, isLoading, stop, setMessages, error, reload } = useChat({
    id: conversationId ?? "default",
    api: "/api/chat",
    body,
    fetch: chatFetch as typeof fetch,
    // يخفّض تحديثات الحالة أثناء البث (توكن → 50ms) ويمنع حلقة "Maximum update depth"
    experimental_throttle: 50,
    onFinish: (msg, { usage }) => {
      // نجح الطلب — المسودة المحفوظة للاسترجاع لم تعد مطلوبة
      sentStashRef.current = null;
      const s = settingsRef.current;
      const used = usedRef.current ?? { providerId: s.activeProviderId, model: s.model, baseURL: "" };
      const fb = fellBackRef.current;
      const promptT = usage?.promptTokens ?? estimateTokens(messagesRef.current.map((m) => m.content).join("\n"));
      const compT = usage?.completionTokens ?? estimateTokens(msg.content);
      // usage الحقيقي لهذا الرد (لعدّاد التوكنز)
      if (msg?.id && (promptT || compT)) {
        const u = { prompt: promptT, completion: compT };
        setUsageById((prev) => (prev[msg.id] ? prev : { ...prev, [msg.id]: u }));
      }
      // سجل الاستهلاك 1.1 — kind:"chat" مع الموديل الفعلي (بعد الاحتياطي/الموجه)
      logUsage({
        conversationId: conversationId ?? undefined,
        kind: "chat",
        providerId: used.providerId,
        model: used.model,
        promptTokens: promptT,
        completionTokens: compT,
        costUSD: resolveCostUSD(promptT, compT, used.model, s.providers[used.providerId]?.pricing),
        latencyMs: sendStartRef.current ? Date.now() - sendStartRef.current : 0,
        ok: true,
      });
      sendStartRef.current = 0;
      // الموديل الفعلي في الرسالة 1.2 + إشعار التحويل
      if (msg?.id) {
        const note = fb ? `⤷ تم التحويل تلقائياً إلى ${used.model} بسبب ${fb.reason}` : undefined;
        setMetaById((prev) => ({ ...prev, [msg.id]: { providerId: used.providerId, model: used.model, ...(note ? { fallbackNote: note } : {}) } }));
        if (fb) setFallbackInfo({ model: used.model, providerId: used.providerId, reason: fb.reason });
      }
      const ov = routerOverrideRef.current;
      if (ov && msg?.role === "assistant") {
        setLastRouter({ level: ov.level, providerId: used.providerId, model: used.model });
        lastLevelRef.current = ov.level;
      }
      // عنوان تلقائي بعد أول رد فقط: مرة واحدة لكل محادثة، وللاحتياطي فقط (لا يدوي ولا مولّد سابقاً)
      // يُقرأ السؤال من المرآة الحية لأن مرجع الحفظ المؤجل قد يكون فارغاً حينها
      if (
        conversationId &&
        !titleReqSet.current.has(conversationId) &&
        titleSourceRef.current !== "manual" &&
        titleSourceRef.current !== "ai"
      ) {
        titleReqSet.current.add(conversationId);
        const firstUser = messagesRef.current.find((m) => m.role === "user")?.content ?? "";
        void requestAutoTitle(conversationId, firstUser);
      }
    },
  });

  // حدّث المرآة الحية بعد كل render لتقرأها onFinish
  messagesRef.current = messages;

  // سجل فشل الطلب مرة واحدة لكل خطأ — خارج JSX حتى لا يتكرر مع كل render
  // ويسجَّل في سجل الاستهلاك kind:"chat" مع ok:false (1.1)
  const lastLoggedError = useRef<string | null>(null);
  useEffect(() => {
    if (!error) return;
    const key = error.message || "err";
    console.error("[chat] request failed:", {
      model: settingsRef.current.model,
      baseURL: getActiveConnection(settingsRef.current).baseURL,
      message: (error.message || "حدث خطأ من المزود.").slice(0, 500),
    });
    if (lastLoggedError.current === key) return;
    lastLoggedError.current = key;
    const s = settingsRef.current;
    const used = usedRef.current ?? { providerId: s.activeProviderId, model: s.model, baseURL: "" };
    const m = /status\s*(\d{3})/i.exec(error.message || "");
    const status = m ? parseInt(m[1], 10) : undefined;
    let parsedStatus: number | undefined = status;
    try {
      const p = JSON.parse(error.message) as { error?: string };
      if (typeof p?.error === "string") {
        const mm = /\b(4\d\d|5\d\d)\b/.exec(p.error);
        if (mm) parsedStatus = parseInt(mm[1], 10);
      }
    } catch {
      // ليست JSON — تجاهل
    }
    logUsage({
      conversationId: conversationId ?? undefined,
      kind: "chat",
      providerId: used.providerId,
      model: used.model,
      promptTokens: estimateTokens(messagesRef.current.map((mm) => mm.content).join("\n")),
      completionTokens: 0,
      costUSD: null,
      latencyMs: sendStartRef.current ? Date.now() - sendStartRef.current : 0,
      ok: false,
      ...(parsedStatus ? { errorStatus: parsedStatus } : {}),
    });
    sendStartRef.current = 0;
  }, [error, conversationId]);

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
        ...(m.attachments?.length ? { experimental_attachments: m.attachments } : {}),
      }))
    );
    setStickToBottom(true);
    setAttachments([]);
    setSearchQuery("");
    setUsageById({});
    setMetaById({});
    setFallbackInfo(null);
    setLastRouter(null);
    setRouterOverride(null);
    routerOverrideRef.current = null;
    usedRef.current = null;
    fellBackRef.current = null;
    sendStartRef.current = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // حفظ تلقائي مخفّض (debounce 800ms) بدل الحفظ مع كل توكن أثناء البث.
  // مع حارس "لا تحفظ إن لم يتغير شيء" حتى لا تتحول دورة
  // (useChat → حفظ → setState → إعادة render) إلى حلقة لانهائية.
  const saveSnapshot = useCallback(() => {
    if (!conversationId) return;
    if (messages.length === 0) return;
    const prevById = new Map(initialMessages.map((m) => [m.id, m.createdAt]));
    const metaSnap = metaById;
    const mapped: ChatMessage[] = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        // حافظ على createdAt الأصلي حتى لا تُكسر الاستعادة/الترتيب الزمني
        createdAt: prevById.get(m.id) ?? Date.now(),
        ...(m.experimental_attachments?.length
          ? { attachments: m.experimental_attachments as MessageAttachment[] }
          : {}),
        ...(metaSnap[m.id]?.model ? { model: metaSnap[m.id].model } : {}),
        ...(metaSnap[m.id]?.providerId ? { providerId: metaSnap[m.id].providerId } : {}),
        ...(metaSnap[m.id]?.fallbackNote ? { fallbackNote: metaSnap[m.id].fallbackNote } : {}),
      }));
    const same =
      mapped.length === initialMessages.length &&
      mapped.every(
        (m, i) =>
          m.id === initialMessages[i]?.id &&
          m.content === initialMessages[i]?.content &&
          (m.attachments?.length ?? 0) === (initialMessages[i]?.attachments?.length ?? 0) &&
          (m.model ?? '') === (initialMessages[i]?.model ?? '') &&
          (m.providerId ?? '') === (initialMessages[i]?.providerId ?? '')
      );
    if (same) return;
    const firstUser = messages.find((m) => m.role === "user")?.content;
    onMessagesChange(conversationId, mapped, firstUser);
  }, [messages, conversationId, initialMessages, onMessagesChange, metaById]);

  useEffect(() => {
    if (!conversationId || messages.length === 0) return;
    const t = setTimeout(saveSnapshot, 800);
    return () => clearTimeout(t);
  }, [messages, conversationId, saveSnapshot]);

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

  const addFiles = async (files: FileList) => {
    setAttachmentError("");
    const room = MAX_ATTACHMENTS - attachments.length;
    if (room <= 0) {
      setAttachmentError(`الحد الأقصى ${MAX_ATTACHMENTS} مرفقات في الرسالة الواحدة.`);
      return;
    }
    const picked = Array.from(files).slice(0, room);
    const results: MessageAttachment[] = [];
    for (const f of picked) {
      try {
        if (f.type.startsWith("image/")) results.push(await compressImage(f));
        else if (isTextFile(f)) results.push(await readTextFile(f));
        else setAttachmentError("نوع الملف غير مدعوم — الصور أو ملفات نصية (.txt/.md/.json/.csv) فقط.");
      } catch (e) {
        setAttachmentError(e instanceof Error ? e.message : "تعذر إرفاق الملف.");
      }
    }
    if (results.length) setAttachments((prev) => [...prev, ...results].slice(0, MAX_ATTACHMENTS));
  };

  // مسودة أُرسلت وننتظر ردها — تُسترجع للخانة إذا فشل الطلب حتى لا يضيع النص
  const sentStashRef = useRef<{ text: string; atts: MessageAttachment[] } | null>(null);

  const doSend = async (forced?: { providerId: string; model: string; level?: RouterLevel }) => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;
    const st = settingsRef.current;
    // اختيار الموديل تلقائياً 1.3 — معطّل افتراضياً
    let ov: { providerId: string; model: string; level: RouterLevel } | null = null;
    if (forced) {
      ov = { providerId: forced.providerId, model: forced.model, level: forced.level ?? 'strong' };
    } else if (st.autoRouter?.enabled) {
      const lvl = classifyQuery(input, attachments.length > 0, lastLevelRef.current === 'strong');
      const pair = lvl === 'strong' ? st.autoRouter.strong : st.autoRouter.fast;
      if (pair?.model) ov = { providerId: pair.providerId, model: pair.model, level: lvl };
    }
    const target = ov ?? { providerId: st.activeProviderId, model: st.model };
    // الميزانية 1.4 — عند 100% نطلب تأكيداً لكل رسالة مدفوعة (المجانية لا تتأثر)
    const budget = st.monthlyBudgetUSD;
    if (budget && budget > 0 && !budgetConfirm && !skipBudgetRef.current) {
      try {
        const { currentMonthCost } = await import('@/lib/usage');
        const spent = currentMonthCost();
        if (spent >= budget && !isFreeModel(target.model)) {
          setBudgetConfirm({ providerId: target.providerId, model: target.model });
          return;
        }
      } catch {}
    }
    setRouterOverride(ov);
    routerOverrideRef.current = ov;
    skipBudgetRef.current = false;
    setFallbackInfo(null);
    // امسح الخانة فوراً قبل بدء الطلب — لا تنتظر انتهاء التوليد
    const savedText = input;
    const savedAtts = attachments;
    setInput("");
    setAttachments([]);
    setAttachmentError("");
    setStickToBottom(true);
    sendStartRef.current = Date.now();
    sentStashRef.current = { text: savedText, atts: savedAtts };
    const imageAtts = savedAtts.filter((a) => a.url);
    const textAtts = savedAtts.filter((a) => !a.url && a.text);
    const textBlock = textAtts.map((a) => `\n\n[📄 ${a.name}]:\n${a.text}`).join("");
    const full = (savedText.trim() || (textAtts.length ? "اشرح/لخص الملفات المرفقة:" : "")) + textBlock;
    // نحفظ كل المرفقات للعرض، لكن نرسل الصور فقط كـ attachments (النص مضمَّن في المحتوى)
    const allAtts = savedAtts.length ? savedAtts : undefined;
    const opts = imageAtts.length ? { experimental_attachments: imageAtts } : undefined;
    try {
      await append({ role: "user", content: full }, opts as never);
      // أرفق بيانات العرض (بما فيها النصية) مع رسالة المستخدم المحفوظة
      if (allAtts) {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (!last || last.role !== "user") return prev;
          return [...prev.slice(0, -1), { ...last, experimental_attachments: allAtts } as never];
        });
      }
    } catch {
      // append يرمي عند فشل الإرسال — أرجع النص للخانة، ويُعرض الخطأ عبر error من useChat
      setInput(savedText);
      setAttachments(savedAtts);
      sentStashRef.current = null;
    }
  };

  const send = () => void doSend();

  // إذا فشل الطلب ووصل error من useChat (دون رمي) والخانة فارغة — أرجع المسودة المحفوظة
  useEffect(() => {
    if (error && sentStashRef.current && !input) {
      setInput(sentStashRef.current.text);
      setAttachments(sentStashRef.current.atts);
      sentStashRef.current = null;
    }
  }, [error, input, setInput]);

  // نتائج البحث داخل المحادثة + التنقل بينها (Ctrl+F)
  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [] as number[];
    return messages.reduce<number[]>((acc, m, i) => {
      if (m.content.toLowerCase().includes(q)) acc.push(i);
      return acc;
    }, []);
  }, [messages, searchQuery]);

  // مجموع توكنز المحادثة كاملة: المكتوب (تقدير) + المولّد (usage الحقيقي من onFinish).
  // نستخدم completion فقط للردود حتى لا يتضاعف العد (promptTokens تراكمية)، ويُحدَّث بعد كل رد.
  const conversationTokens = useMemo(() => {
    let sum = estimateTokens(settings.systemPrompt ?? "") + estimateTokens(input);
    for (const m of messages) {
      if (m.role !== "user" && m.role !== "assistant") continue;
      const u = usageById[m.id];
      if (m.role === "assistant" && u) sum += u.completion;
      else sum += estimateTokens(m.content);
    }
    return sum;
  }, [messages, input, settings.systemPrompt, usageById]);

  useEffect(() => {
    setMatchIdx(0);
  }, [searchQuery]);

  useEffect(() => {
    const idx = matches[matchIdx];
    if (idx === undefined) return;
    const id = messages[idx]?.id;
    if (id) document.getElementById(`msg-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [matchIdx, matches, messages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && messages.length > 0) {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => document.querySelector<HTMLInputElement>("[data-msg-search]")?.focus(), 30);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [messages.length]);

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
        <CompareView
          settings={settings}
          onSave={onSaveComparison}
          onSettingsChange={onSettingsChange}
          onOpenSettings={onOpenSettings}
        />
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
              onClick={() => setSearchOpen((v) => !v)}
              title="بحث داخل المحادثة (Ctrl+F)"
              aria-label="بحث داخل المحادثة"
              aria-pressed={searchOpen}
              className="text-xs px-3 py-1.5 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-1"
            >
              <Search size={12} /> بحث
            </button>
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
      {searchOpen && messages.length > 0 && (
        <div className="px-4 max-w-3xl mx-auto w-full" dir="rtl">
          <div className="flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#2f2f2f] px-2 py-1.5">
            <Search size={14} className="text-zinc-400 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (matches.length === 0) return;
                  setMatchIdx((i) => (e.shiftKey ? (i - 1 + matches.length) % matches.length : (i + 1) % matches.length));
                } else if (e.key === "Escape") {
                  setSearchOpen(false);
                  setSearchQuery("");
                }
              }}
              data-msg-search
              placeholder="ابحث في هذه المحادثة… (Enter للتنقل)"
              aria-label="بحث داخل المحادثة"
              className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-zinc-500"
            />
            <span className="text-[11px] text-zinc-500 shrink-0 tabular-nums" aria-live="polite">
              {searchQuery.trim()
                ? matches.length
                  ? `${matchIdx + 1}/${matches.length}`
                  : "0/0"
                : ""}
            </span>
            <button
              onClick={() => matches.length && setMatchIdx((i) => (i - 1 + matches.length) % matches.length)}
              disabled={matches.length === 0}
              aria-label="النتيجة السابقة"
              className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronUp size={14} />
            </button>
            <button
              onClick={() => matches.length && setMatchIdx((i) => (i + 1) % matches.length)}
              disabled={matches.length === 0}
              aria-label="النتيجة التالية"
              className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronDown size={14} />
            </button>
            <button
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              aria-label="إغلاق البحث"
              className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-white/10"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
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
            <div key={m.id} id={`msg-${m.id}`}>
            <MessageBubble
              message={{
                id: m.id,
                role: m.role as "user" | "assistant",
                content: m.content,
                attachments: m.experimental_attachments as MessageAttachment[] | undefined,
              }}
              highlighted={matches.includes(i) && matches[matchIdx] === i}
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
            </div>
          ))}

          {error && (() => {
            // useChat قد يعيد JSON نصي {"error":"..."} — استخرج الرسالة العربية منه
            const raw = error.message || "حدث خطأ من المزود.";
            // الخادم يرجع JSON بشكل {"error":"..."} — جرّب التحليل الكامل أولاً ثم الـ regex
            let friendly = raw;
            try {
              const parsed = JSON.parse(raw) as { error?: unknown };
              if (parsed && typeof parsed.error === "string" && parsed.error.trim()) {
                friendly = parsed.error;
              } else {
                throw new Error("no-error-field");
              }
            } catch {
              const m = /"error"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(raw);
              if (m) {
                try { friendly = JSON.parse(`"${m[1]}"`); } catch { friendly = m[1]; }
              }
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

      {messages.length >= 80 && messages.length < 100 && (
        <div className="px-4 max-w-3xl mx-auto w-full" dir="rtl">
          <p className="text-[12px] leading-6 rounded-xl px-3 py-2 border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300" role="status">
            ⚠️ محادثة طويلة ({messages.length} رسالة) — قد ترتفع التكلفة وتضيع الدقة. يُفضّل بدء محادثة جديدة ونسخ الخلاصة إليها.
          </p>
        </div>
      )}
      {/* شريط الاحتياطي/الموجه/الميزانية — المرحلة 1 */}
      {(fallbackInfo || (lastRouter && settings.autoRouter?.enabled)) && (
        <div className="px-4 max-w-3xl mx-auto w-full space-y-1.5" dir="rtl" aria-live="polite">
          {fallbackInfo && (
            <p className="text-[12px] leading-6 rounded-xl px-3 py-2 border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              ⤷ تم التحويل تلقائيا الى <span dir="ltr" className="font-mono">{shortModelName(fallbackInfo.model)}</span> ({providerLabel(fallbackInfo.providerId)}) بسبب {fallbackInfo.reason}
            </p>
          )}
          {lastRouter && settings.autoRouter?.enabled && (
            <div className="flex items-center gap-2 text-[12px] rounded-xl px-3 py-2 border border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400">
              <span>تم الاختيار تلقائيا: <span dir="ltr" className="font-mono">{shortModelName(lastRouter.model)}</span> ({lastRouter.level === 'strong' ? 'قوي' : 'سريع'})</span>
              {lastRouter.level === 'fast' && settings.autoRouter?.strong && (
                <button onClick={() => { const sp = settingsRef.current.autoRouter?.strong; if (sp) void doSend({ providerId: sp.providerId, model: sp.model, level: 'strong' }); }} aria-label="اعد بالموديل القوي" className="ms-auto text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500">اعد بالموديل القوي</button>
              )}
            </div>
          )}
        </div>
      )}
      {budgetConfirm && (
        <div className="px-4 max-w-3xl mx-auto w-full" dir="rtl" role="alertdialog" aria-label="تاكيد تجاوز الميزانية">
          <div className="text-[12px] leading-6 rounded-xl px-3 py-2.5 border border-red-300 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            <p className="font-semibold">تجاوزت حد الميزانية الشهري — ارسال الى <span dir="ltr" className="font-mono">{budgetConfirm.model}</span> رغم ذلك؟ (المجانية لا تتاثر)</p>
            <div className="flex gap-2 mt-2">
              <button onClick={() => { const b = { ...budgetConfirm }; skipBudgetRef.current = true; setBudgetConfirm(null); void doSend({ providerId: b.providerId, model: b.model, level: 'strong' }); }} aria-label="تاكيد الارسال رغم تجاوز الميزانية" className="text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-500">ارسال رغم ذلك</button>
              <button onClick={() => setBudgetConfirm(null)} aria-label="الغاء الارسال" className="text-[11px] px-3 py-1.5 rounded-lg border border-red-300 hover:bg-red-100 dark:border-red-500/30">الغاء</button>
            </div>
          </div>
        </div>
      )}
      {/* الإدخال */}
      <div className="p-4 pt-1">
        <ChatInput
          value={input}
          onChange={setInput}
          onSend={send}
          onStop={stop}
          isLoading={isLoading}
          model={conn.model}
          systemTokens={estimateTokens(settings.systemPrompt ?? "")}
          conversationTokens={conversationTokens}
          attachments={attachments}
          onAddFiles={addFiles}
          onRemoveAttachment={(i) => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
          attachmentError={attachmentError}
          settings={settings}
          onSelectModel={onSelectModel}
          onOpenSettings={onOpenSettings}
          onSettingsChange={onSettingsChange}
        />
      </div>
    </div>
  );
}
