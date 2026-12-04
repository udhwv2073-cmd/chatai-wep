"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, MessageSquare, PanelRightClose, PanelRightOpen, Pencil, Pin, PinOff, Plus, Search, Settings, Sun, Moon, Trash2 } from "lucide-react";
import { useTheme } from "next-themes";
import { Conversation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { exportAllConversations, getConversationsUsage, importConversations } from "@/lib/storage";

interface Props {
  open: boolean;
  conversations: Conversation[];
  activeId: string | null;
  onToggle: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onSetFolder?: (id: string, folder: string) => void;
  onOpenSettings: () => void;
}

export default function Sidebar({
  open,
  conversations,
  activeId,
  onToggle,
  onNew,
  onSelect,
  onDelete,
  onRename,
  onTogglePin,
  onSetFolder,
  onOpenSettings,
}: Props) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [usage, setUsage] = useState({ bytes: 0, percent: 0 });
  const [quotaFull, setQuotaFull] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // قائمة "نقل لمجلد" داخل الصفحة (بدل window.prompt)
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState("");

  const folders = useMemo(() => {
    const set = new Map<string, number>();
    for (const c of conversations) {
      const f = (c.folder ?? "").trim();
      if (f) set.set(f, (set.get(f) ?? 0) + 1);
    }
    return Array.from(set.entries()).sort((a, b) => a[0].localeCompare(b[0], "ar"));
  }, [conversations]);

  useEffect(() => {
    setMounted(true);
    setUsage(getConversationsUsage());
    const onQuota = () => setQuotaFull(true);
    window.addEventListener("ai-chat:quota-exceeded", onQuota);
    return () => window.removeEventListener("ai-chat:quota-exceeded", onQuota);
  }, [conversations.length]);

  const isDark = mounted ? theme === "dark" : true;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...conversations].sort(
      (a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false) || b.updatedAt - a.updatedAt
    );
    const byFolder =
      folderFilter === "all"
        ? sorted
        : folderFilter === "none"
          ? sorted.filter((c) => !(c.folder ?? "").trim())
          : sorted.filter((c) => (c.folder ?? "").trim() === folderFilter);
    if (!q) return byFolder;
    return byFolder.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.folder ?? "").toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, query, folderFilter]);

  const confirmDelete = (id: string, title: string) => {
    if (window.confirm(`حذف المحادثة «${title}» نهائياً؟`)) onDelete(id);
  };

  return (
    <>
      {/* الشريط الجانبي — على الجوال يظهر كطبقة عائمة */}
      <aside
        className={cn(
          "fixed md:static z-40 h-full flex flex-col shrink-0 bg-[#f9f9f9] dark:bg-[#171717] border-e border-zinc-200 dark:border-white/10 transition-all duration-300",
          open ? "w-[260px]" : "w-0 md:w-[52px] overflow-hidden"
        )}
        dir="rtl"
      >
        <div className={cn("flex flex-col h-full", !open && "hidden md:flex")}>
          {/* الترويسة */}
          <div className="flex items-center justify-between p-2">
            <button
              onClick={onToggle}
              aria-label={open ? "طي الشريط الجانبي" : "فتح الشريط الجانبي"}
              className="p-2 rounded-lg hover:bg-zinc-200 dark:hover:bg-white/10"
              title={open ? "طي الشريط" : "فتح الشريط"}
            >
              {open ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
            </button>
            {open && (
              <button
                onClick={onNew}
                className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg hover:bg-zinc-200 dark:hover:bg-white/10 font-medium"
              >
                <Plus size={16} />
                محادثة جديدة
              </button>
            )}
          </div>

          {open ? (
            <>
              {/* بحث */}
              <div className="px-2 pb-1">
                <div className="relative">
                  <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    name="chat-search"
                    autoComplete="off"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    data-conv-search
                    placeholder="بحث في المحادثات… (Ctrl+K)"
                    aria-label="بحث في المحادثات"
                    className="w-full rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent py-2 pe-3 ps-9 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder:text-zinc-600 dark:placeholder:text-zinc-400"
                  />
                </div>
              </div>
              {/* فلتر المجلدات */}
              {folders.length > 0 && (
                <div className="px-2 pb-1 flex flex-wrap gap-1">
                  <button
                    onClick={() => setFolderFilter("all")}
                    aria-pressed={folderFilter === "all"}
                    className={"text-[11px] px-2 py-1 rounded-full border " + (folderFilter === "all" ? "bg-zinc-900 text-white dark:bg-white dark:text-black border-transparent" : "border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400")}
                  >
                    الكل
                  </button>
                  {folders.map(([f, n]) => (
                    <button
                      key={f}
                      onClick={() => setFolderFilter(folderFilter === f ? "all" : f)}
                      aria-pressed={folderFilter === f}
                      title={`${n} محادثة`}
                      className={"text-[11px] px-2 py-1 rounded-full border " + (folderFilter === f ? "bg-emerald-600 text-white border-transparent" : "border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400")}
                    >
                      📁 {f} ({n})
                    </button>
                  ))}
                </div>
              )}
              {/* قائمة المحادثات */}
              <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
                {conversations.length === 0 && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center mt-6 px-4 leading-6">
                    لا توجد محادثات بعد.
                    <br />
                    ابدأ محادثة جديدة من الأعلى.
                  </p>
                )}
                {conversations.length > 0 && filtered.length === 0 && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center mt-6 px-4 leading-6">
                    لا توجد نتائج مطابقة لبحثك.
                  </p>
                )}
                {filtered.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      "group rounded-lg px-2.5 py-2.5 text-sm cursor-pointer transition",
                      c.id === activeId
                        ? "bg-zinc-200 dark:bg-white/10 font-medium"
                        : "hover:bg-zinc-200/60 dark:hover:bg-white/5"
                    )}
                    onClick={() => {
                      if (editingId !== c.id) {
                        setFolderMenuId(null);
                        onSelect(c.id);
                      }
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                    <MessageSquare size={15} className="shrink-0 text-zinc-500 dark:text-zinc-400" />
                    {editingId === c.id ? (
                      <input
                        value={draft}
                        autoFocus
                        onChange={(e) => setDraft(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            onRename(c.id, draft);
                            setEditingId(null);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        onBlur={() => {
                          if (draft.trim() && draft !== c.title) onRename(c.id, draft);
                          setEditingId(null);
                        }}
                        aria-label="إعادة تسمية المحادثة"
                        className="flex-1 min-w-0 bg-transparent border border-emerald-500 rounded px-1.5 py-0.5 text-[13px] outline-none"
                      />
                    ) : (
                      <span className="flex-1 truncate">
                        {c.folder ? <span className="text-emerald-600">📁 {c.folder} / </span> : null}
                        {c.title}
                      </span>
                    )}
                    {c.pinned && <Pin size={12} className="shrink-0 text-emerald-600" aria-label="مثبتة" />}
                    <div className="flex items-center shrink-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDraft(c.title);
                          setEditingId(c.id);
                        }}
                        className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                        title="إعادة تسمية"
                        aria-label={`إعادة تسمية المحادثة: ${c.title}`}
                      >
                        <Pencil size={13} />
                      </button>
                      {onSetFolder && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setFolderDraft(c.folder ?? "");
                            setFolderMenuId(folderMenuId === c.id ? null : c.id);
                          }}
                          className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 hover:text-emerald-600"
                          title="نقل لمجلد"
                          aria-label={`نقل للمجلد: ${c.title}`}
                          aria-expanded={folderMenuId === c.id}
                        >
                          📁
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(c.id);
                        }}
                        className="p-1 rounded hover:bg-zinc-300 dark:hover:bg-white/10 text-zinc-500 dark:text-zinc-400 hover:text-emerald-600"
                        title={c.pinned ? "إلغاء التثبيت" : "تثبيت"}
                        aria-label={c.pinned ? `إلغاء تثبيت: ${c.title}` : `تثبيت: ${c.title}`}
                      >
                        {c.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          confirmDelete(c.id, c.title);
                        }}
                        className="p-1 rounded hover:bg-red-500/20 text-zinc-500 dark:text-zinc-400 hover:text-red-500"
                        title="حذف"
                        aria-label={`حذف المحادثة: ${c.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    </div>
                    {folderMenuId === c.id && onSetFolder && (
                      <div
                        className="mt-1.5 rounded-lg border border-zinc-300 dark:border-white/15 bg-white dark:bg-[#242424] p-2 space-y-1.5"
                        onClick={(e) => e.stopPropagation()}
                        role="menu"
                        aria-label={`نقل المحادثة إلى مجلد: ${c.title}`}
                      >
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-1 leading-5">
                          انقل إلى مجلد:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {(c.folder ?? "").trim() !== "" && (
                            <button
                              onClick={() => {
                                onSetFolder(c.id, "");
                                setFolderMenuId(null);
                              }}
                              className="text-[11px] px-2 py-1 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:border-red-400 hover:text-red-500"
                            >
                              إزالة من المجلد
                            </button>
                          )}
                          {folders.map(([f]) =>
                            f === (c.folder ?? "").trim() ? null : (
                              <button
                                key={f}
                                onClick={() => {
                                  onSetFolder(c.id, f);
                                  setFolderMenuId(null);
                                }}
                                className="text-[11px] px-2 py-1 rounded-full border border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                              >
                                📁 {f}
                              </button>
                            )
                          )}
                        </div>
                        <div className="flex gap-1">
                          <input
                            value={folderDraft}
                            onChange={(e) => setFolderDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const v = folderDraft.trim().slice(0, 30);
                                if (v && v !== (c.folder ?? "").trim()) onSetFolder(c.id, v);
                                setFolderMenuId(null);
                              } else if (e.key === "Escape") {
                                setFolderMenuId(null);
                              }
                            }}
                            placeholder="مجلد جديد…"
                            aria-label="اسم مجلد جديد"
                            autoFocus
                            className="flex-1 min-w-0 rounded-lg border border-zinc-300 dark:border-white/15 bg-transparent px-2 py-1.5 text-[12px] outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                          <button
                            onClick={() => {
                              const v = folderDraft.trim().slice(0, 30);
                              if (v && v !== (c.folder ?? "").trim()) onSetFolder(c.id, v);
                              setFolderMenuId(null);
                            }}
                            className="shrink-0 text-[12px] font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
                          >
                            نقل
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* النسخ الاحتياطي + التخزين */}
              <div className="px-2 pb-1 space-y-1">
                {(usage.percent > 80 || quotaFull) && (
                  <p className="text-[11px] leading-5 rounded-lg px-2.5 py-2 border bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300" role="alert">
                    {quotaFull
                      ? "التخزين ممتلئ — احذف محادثات قديمة أو نزّل نسخة احتياطية."
                      : `التخزين يقترب من الامتلاء (${Math.round(usage.percent)}%) — نزّل نسخة احتياطية.`}
                  </p>
                )}
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      const blob = new Blob([exportAllConversations()], { type: "application/json;charset=utf-8" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `ai-chat-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                    title="تنزيل كل المحادثات كملف JSON"
                    aria-label="تنزيل نسخة احتياطية"
                    className="flex-1 text-[11px] px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    💾 نسخة احتياطية
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    title="استيراد نسخة احتياطية JSON"
                    aria-label="استيراد نسخة احتياطية"
                    className="flex-1 text-[11px] px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/5"
                  >
                    📥 استيراد
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    aria-label="اختر ملف النسخة الاحتياطية"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => {
                        try {
                          const n = importConversations(String(r.result ?? "[]"));
                          alert(`تم استيراد ${n} محادثة — حدّث الصفحة لرؤيتها.`);
                          setUsage(getConversationsUsage());
                        } catch {
                          alert("ملف غير صالح — تعذر الاستيراد.");
                        }
                      };
                      r.readAsText(f);
                      e.target.value = "";
                    }}
                  />
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-500 px-1">
                  التخزين محلي: {(usage.bytes / 1024).toFixed(0)}KB من ~5MB ({Math.round(usage.percent)}%)
                </p>
              </div>
              {/* الأسفل: الثيم + الإعدادات */}
              <div className="p-2 border-t border-zinc-200 dark:border-white/10 space-y-1">
                <button
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm hover:bg-zinc-200 dark:hover:bg-white/10"
                >
                  {isDark ? <Sun size={16} /> : <Moon size={16} />}
                  {isDark ? "الوضع النهاري" : "الوضع الليلي"}
                </button>
                <button
                  onClick={onOpenSettings}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm hover:bg-zinc-200 dark:hover:bg-white/10"
                >
                  <Settings size={16} />
                  الإعدادات
                </button>
              </div>
            </>
          ) : (
            <div className="hidden md:flex flex-col items-center gap-1 p-1">
              <button
                onClick={onNew}
                aria-label="محادثة جديدة"
                className="p-2.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-white/10"
                title="محادثة جديدة"
              >
                <Plus size={18} />
              </button>
              <button
                onClick={onOpenSettings}
                aria-label="فتح الإعدادات"
                className="p-2.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-white/10"
                title="الإعدادات"
              >
                <Settings size={18} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
