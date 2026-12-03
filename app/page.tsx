"use client";

import { useCallback, useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import ChatWindow from "@/components/ChatWindow";
import UsagePanel from "@/components/UsagePanel";
import SettingsModal, { SettingsTab } from "@/components/SettingsModal";
import { useConversations, resolveTitleSource } from "@/hooks/useConversations";
import { AgentSettings, DEFAULT_SETTINGS, ChatMessage } from "@/lib/types";
import { loadSettings, saveSettings } from "@/lib/settings";

export default function Home() {
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("providers");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [usageOpen, setUsageOpen] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());
    // على الجوال: ابدأ بشريط مغلق
    if (window.innerWidth < 768) setSidebarOpen(false);
  }, []);

  const { conversations, active, activeId, loaded, createConversation, createConversationWith, selectConversation, deleteConversation, renameConversation, autoTitleConversation, togglePin, setConversationFolder, persistMessages } =
    useConversations(settings.model);

  const handleSaveSettings = useCallback((s: AgentSettings) => {
    setSettings(s);
    saveSettings(s);
  }, []);

  const handleSaveBudget = useCallback((v: number | null) => {
    setSettings((prev) => {
      const next = { ...prev, monthlyBudgetUSD: v };
      saveSettings(next);
      return next;
    });
  }, []);

  const openSettings = useCallback((tab: SettingsTab = "providers") => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  /** اختيار مزود/موديل من خانة الكتابة — يُحفظ فوراً ويُضاف لآخر الاختيارات */
  const handleSelectModel = useCallback((providerId: string, model: string) => {
    setSettings((prev) => {
      const next: AgentSettings = {
        ...prev,
        activeProviderId: providerId,
        model,
        recentModels: [
          { providerId, model },
          ...(prev.recentModels ?? []).filter((r) => !(r.providerId === providerId && r.model === model)),
        ].slice(0, 5),
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleMessagesChange = useCallback(
    (conversationId: string, messages: ChatMessage[], firstUserText?: string) => {
      void persistMessages(conversationId, messages, firstUserText);
    },
    [persistMessages]
  );

  // عنوان تلقائي بعد أول رد — الـ hook يتجاهله إن أعاد المستخدم التسمية يدوياً
  const handleAutoTitle = useCallback(
    (conversationId: string, title: string) => {
      autoTitleConversation(conversationId, title);
    },
    [autoTitleConversation]
  );

  const handleSaveComparison = useCallback(
    (msgs: { role: "user" | "assistant"; content: string }[]) => {
      const now = Date.now();
      const withIds: ChatMessage[] = msgs.map((m, i) => ({
        id: `cmp-${now.toString(36)}-${i}`,
        role: m.role,
        content: m.content,
        createdAt: now + i,
      }));
      void createConversationWith(withIds);
    },
    [createConversationWith]
  );

  const handleNew = useCallback(() => {
    createConversation();
    if (window.innerWidth < 768) setSidebarOpen(false);
  }, [createConversation]);

  // اختصارات: Ctrl+K للبحث، Ctrl+Shift+O لمحادثة جديدة
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSidebarOpen(true);
        setTimeout(() => {
          document.querySelector<HTMLInputElement>("[data-conv-search]")?.focus();
        }, 50);
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleNew();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleNew]);

  // أنشئ محادثة أولى تلقائياً عند أول تشغيل
  useEffect(() => {
    if (loaded && conversations.length === 0) createConversation();
  }, [loaded, conversations.length, createConversation]);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-white dark:bg-[#212121]">
      {/* طبقة تعتيم للجوال */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        open={sidebarOpen}
        conversations={conversations}
        activeId={activeId}
        onToggle={() => setSidebarOpen((v) => !v)}
        onNew={handleNew}
        onSelect={(id) => {
          selectConversation(id);
          if (window.innerWidth < 768) setSidebarOpen(false);
        }}
        onDelete={deleteConversation}
        onRename={renameConversation}
        onTogglePin={togglePin}
        onSetFolder={setConversationFolder}
        onOpenSettings={() => openSettings("providers")}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <h1 className="sr-only">AI Chat — مساعدك الذكي</h1>
        {/* شريط علوي مصغر للجوال */}
        <div className="md:hidden flex items-center justify-between px-3 py-2 border-b border-zinc-200 dark:border-white/10">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-sm px-3 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            ☰ القائمة
          </button>
          <button
            onClick={handleNew}
            className="text-sm px-3 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            ＋ جديد
          </button>
        </div>

        {loaded && (
          <ChatWindow
            conversationId={activeId}
            initialMessages={active?.messages ?? []}
            settings={settings}
            onMessagesChange={handleMessagesChange}
            onSaveComparison={handleSaveComparison}
            onAutoTitle={handleAutoTitle}
            titleSource={active ? resolveTitleSource(active) : undefined}
            onSelectModel={handleSelectModel}
            onOpenSettings={() => openSettings("providers")}
            onSettingsChange={handleSaveSettings}
          />
        )}
      </main>

      <UsagePanel open={usageOpen} onClose={() => setUsageOpen(false)} budgetUSD={settings.monthlyBudgetUSD} onSaveBudget={handleSaveBudget} />

      <SettingsModal
        open={settingsOpen}
        initial={settings}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
