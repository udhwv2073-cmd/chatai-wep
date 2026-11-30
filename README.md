# AI Chat — تطبيق دردشة مع الذكاء الاصطناعي (ChatGPT Clone + SaaS Ready)

تطبيق ويب متكامل للدردشة مع الذكاء الاصطناعي بواجهة احترافية مطابقة لتجربة ChatGPT،
مبني بـ **Next.js 14 (App Router) + TypeScript + Tailwind + Vercel AI SDK**.
الكود مهيكل ليكون قابلاً للتوسع إلى مشروع تجاري كامل (SaaS).

## 1) أوامر التيرمينال — إنشاء المشروع وتثبيت المكتبات

```bash
# إنشاء المشروع (إذا بدأت من الصفر)
npx create-next-app@14 ai-chat-saas --typescript --tailwind --app --no-src-dir --import-alias "@/*"
cd ai-chat-saas

# تثبيت المكتبات المطلوبة
npm install ai @ai-sdk/openai react-markdown remark-gfm lucide-react next-themes
npm install -D autoprefixer postcss tailwindcss

# التشغيل
cp .env.example .env   # ثم ضع مفتاحك (اختياري — يمكن إدخاله من الواجهة)
npm run dev             # افتح http://localhost:3000
```

> هذا المستودع جاهز مسبقاً — يكفي تنفيذ: `npm install` ثم `npm run dev`.

## 2) هيكلة الملفات (Folder Structure)

```
ai-chat-saas/
├── app/
│   ├── layout.tsx            # الجذر + ThemeProvider (ليلي افتراضي)
│   ├── globals.css           # Tailwind + تنسيقات Markdown + RTL
│   ├── page.tsx              # الصفحة الرئيسية (تجمع Sidebar + Chat)
│   └── api/chat/route.ts     # Backend: يستقبل الإعدادات ويبث الرد (Streaming)
├── components/
│   ├── Sidebar.tsx           # الشريط الجانبي + المحادثات + الثيم + زر الإعدادات
│   ├── ChatWindow.tsx        # منطق useChat + عرض الرسائل + حفظ تلقائي
│   ├── ChatInput.tsx         # صندوق الإدخال الذكي (Enter/Shift+Enter + إيقاف)
│   ├── MessageBubble.tsx     # فقاعة الرسالة + كشف RTL تلقائي
│   ├── Markdown.tsx          # عرض Markdown + جداول + زر نسخ الكود
│   └── SettingsModal.tsx     # نافذة BaseURL / API Key / Model / System Prompt
├── hooks/
│   └── useConversations.ts   # إدارة المحادثات (إنشاء/حذف/اختيار/حفظ)
├── lib/
│   ├── types.ts              # الأنواع + DEFAULT_SETTINGS (مرجع للتوسعة)
│   ├── settings.ts           # حفظ/تحميل إعدادات الوكيل من LocalStorage
│   ├── storage.ts            # طبقة Repository — بدّلها بـ API/DB مستقبلاً دون تغيير الكود
│   └── utils.ts              # cn + كشف العربية + توليد العناوين
├── .env.example
├── tailwind.config.ts        # darkMode: "class"
└── package.json
```

### كيف تتوسع إلى SaaS لاحقاً؟
1. **قاعدة البيانات:** نفّذ `ApiChatRepository` في `lib/storage.ts` ليستدعي
   `/api/conversations` بدل LocalStorage (نفس الواجهة — صفر تغيير في المكونات).
2. **المصادقة:** أضف NextAuth/Auth.js واحمِ `/api/chat` بالجلسة.
3. **الفوترة:** أضف Stripe + جدول `subscriptions` وحدّد الكوتا حسب الخطة.
4. **وكلاء متعددون:** خزّن عدة `AgentSettings` لكل مستخدم بدل إعداد واحد.

## 3) شرح التشغيل والإعدادات

| الحقل | الوصف | مثال |
|---|---|---|
| **Base URL** | رابط أي مزود متوافق مع OpenAI | OpenAI: `https://api.openai.com/v1` — OpenRouter: `https://openrouter.ai/api/v1` — Ollama: `http://localhost:11434/v1` — n8n/Flowise: رابط الـ Endpoint |
| **API Key** | يُحفظ في متصفحك فقط ويُرسل عبر الـ Backend | `sk-...` |
| **Model Name** | اسم الموديل/الوكيل | `gpt-4o` / `openai/gpt-4o` / `llama3.1` |
| **System Prompt** | شخصية الوكيل | `You are a helpful assistant...` |

- **Streaming:** الرد يُبث كلمة كلمة عبر `streamText().toDataStreamResponse()` في `app/api/chat/route.ts`
  ويُعرض عبر `useChat` من `ai/react`، مع زر **إيقاف التوليد** (`stop()`).
- **الوضع الليلي:** افتراضي عبر `next-themes` (`defaultTheme="dark"`) مع زر تبديل في الشريط الجانبي.
- **RTL تلقائي:** كل رسالة تُفحص (`isArabic`) ويُضبط `dir="rtl/ltr"` حسب محتواها.
- **ملاحظة:** إن أدخلت `https://openai.com` (بدون `/v1`) يحوّلها الـ Backend تلقائياً
  إلى `https://api.openai.com/v1` حتى لا يفشل الاتصال.

## 4) سكربتات

```bash
npm run dev    # تطوير
npm run build  # بناء الإنتاج
npm start      # تشغيل الإنتاج
```
