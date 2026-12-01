"use client";

import { useEffect, useState } from "react";
import { MessageSquare, PanelRightClose, PanelRightOpen, Plus, Settings, Sun, Moon, Trash2 } from "lucide-react";
import { useTheme } from "next-themes";
import { Conversation } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  conversations: Conversation[];
  activeId: string | null;
  onToggle: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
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
  onOpenSettings,
}: Props) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? theme === "dark" : true;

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
              {/* قائمة المحادثات */}
              <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
                {conversations.length === 0 && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 text-center mt-6 px-4 leading-6">
                    لا توجد محادثات بعد.
                    <br />
                    ابدأ محادثة جديدة من الأعلى.
                  </p>
                )}
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      "group flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm cursor-pointer transition",
                      c.id === activeId
                        ? "bg-zinc-200 dark:bg-white/10 font-medium"
                        : "hover:bg-zinc-200/60 dark:hover:bg-white/5"
                    )}
                    onClick={() => onSelect(c.id)}
                  >
                    <MessageSquare size={15} className="shrink-0 text-zinc-500" />
                    <span className="flex-1 truncate">{c.title}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(c.id);
                      }}
                      className="opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 p-1 rounded hover:bg-red-500/20 text-zinc-500 hover:text-red-500"
                      title="حذف"
                      aria-label={`حذف المحادثة: ${c.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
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
