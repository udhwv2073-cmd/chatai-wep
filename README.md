<div align="center">

# 🤖 AI Chat — مساعدك الذكي

**تجربة ChatGPT كاملة، بأي مزود تريده — مع اختبار ربط حقيقي وفلتر للموديلات المجانية**

![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-v4-000?logo=vercel)
![Tailwind](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss)
![License](https://img.shields.io/badge/License-Private-red)

[🚀 التشغيل السريع](#-التشغيل-السريع) •
[⚙️ الربط](#️-الربط-بالخطوات) •
[🤖 المزودون](#-المزودون-المدعومون) •
[🏗️ الهيكل](#️-هيكل-المشروع) •
[☁️ التوسع SaaS](#️-التوسع-إلى-saas)

</div>

---

## ✨ المزايا

| الميزة | الوصف |
|---|---|
| 💬 **دردشة ببث حي** | Streaming كلمة-كلمة عبر Vercel AI SDK + زر إيقاف |
| 🔌 **اختبار ربط حقيقي** | زر واحد يجلب `GET {baseURL}/models` الفعلية من مزودك — لا بيانات وهمية |
| 🎁 **زر Free** | يعرض الموديلات المجانية **لنفس المزود فقط** مع عدّاد |
| 🤖 **17 مزوداً جاهزاً** | OpenAI، OpenRouter، DeepSeek، Groq، Gemini، Mistral، Together، Grok، Perplexity، Fireworks، Cohere، **OpenCode Zen / Go**، Ollama، LM Studio، LiteLLM، n8n/Flowise |
| 🔄 **وكلاء + Webhooks** | الـ Backend يبث للمزودات القياسية، ويتحول تلقائياً لرد نصي مع n8n/Flowise |
| 🛡️ **أخطاء واضحة** | 401/404/429 تُترجم لرسالة عربية + زر إعادة المحاولة بدل تعليق التطبيق |
| 📜 **تمرير ذكي** | يلتصق بالأسفل أثناء التوليد، ولا يجبرك على النزول إذا صعدت لتقرأ |
| 🌙 **ليلي افتراضي** | `next-themes` بدون وميض Hydration |
| ↔️ **RTL تلقائي** | كل رسالة تُكشف لغتها ويُضبط اتجاهها |
| 💾 **خصوصية** | المفتاح والمحادثات في متصفحك فقط (LocalStorage) |

---

## 🚀 التشغيل السريع

```bash
npm install
npm run dev      # افتح http://localhost:3000
```

> المفتاح اختياري في `.env` (`OPENAI_API_KEY` للـ Base الرسمي فقط) — ويمكنك إدخاله من زر ⚙️ الإعدادات في الشريط الجانبي.
>
> ⚠️ **ملاحظة عن المحلي:** روابط `localhost` (Ollama / LM Studio) تعمل فقط عند تشغيل التطبيق على جهازك (`npm run dev`) — النسخ المنشورة على الإنترنت لا تصل إلى جهازك.

```bash
npm run build    # فحص الإنتاج ✅
npm start        # تشغيل الإنتاج
```

---

## ⚙️ الربط بالخطوات

1. افتح ⚙️ **الإعدادات** من الشريط الجانبي
2. اختر المزود من **1️⃣ اختر المزود** (يعبّئ `Base URL` تلقائياً)
3. الصق **API Key** الخاص بك
4. اضغط **🔌 اختبار الربط** — ستظهر `تم الربط بنجاح ✅ — هذا المزود يعرض N موديل`
5. اختر موديلاً من القائمة (أو فعّل 🎁 **Free** للمجانية فقط، وابحث بالاسم)
6. **حفظ الإعدادات** وابدأ الدردشة 💬

### مثال: OpenCode Zen / Go

| الحقل | Zen | Go |
|---|---|---|
| Base URL | `https://opencode.ai/zen/v1` | `https://opencode.ai/zen/go/v1` |
| API Key | من `opencode.ai/auth` | مفتاح اشتراك Go |
| موديل مقترح | `glm-5.1` أو `deepseek-v4-pro` | `glm-5.1` |

> موديلات `gpt-5/6` و `claude-fable` في Zen تعمل عبر `/responses` — يختارها الـ Backend تلقائياً.

---

## 🤖 المزودون المدعومون

| المزود | Base URL | موديل مثال |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-2.0-flash` |
| Mistral | `https://api.mistral.ai/v1` | `mistral-small-latest` |
| Together AI | `https://api.together.xyz/v1` | `meta-llama/Llama-3.3-70B-Instruct-Turbo` |
| xAI Grok | `https://api.x.ai/v1` | `grok-beta` |
| Perplexity | `https://api.perplexity.ai` | `llama-3.1-sonar-small-128k-online` |
| Fireworks | `https://api.fireworks.ai/inference/v1` | `accounts/fireworks/models/llama-v3p1-70b-instruct` |
| Cohere | `https://api.cohere.ai/compatibility/v1` | `command-r-plus` |
| **OpenCode Zen** | `https://opencode.ai/zen/v1` | `glm-5.1` |
| **OpenCode Go** | `https://opencode.ai/zen/go/v1` | `glm-5.1` |
| Ollama (محلي) | `http://localhost:11434/v1` | `llama3.1` |
| LM Studio (محلي) | `http://localhost:1234/v1` | `local-model` |
| LiteLLM | `http://localhost:4000/v1` | `gpt-4o-mini` |
| n8n / Flowise | رابط الـ Endpoint الخاص بك | `agent` |

---

## 🏗️ هيكل المشروع

```
ai-chat-saas/
├── app/
│   ├── layout.tsx              # الجذر + ThemeProvider (ليلي افتراضي، بلا Hydration)
│   ├── page.tsx                # تجمع Sidebar + Chat + Settings
│   └── api/
│       ├── chat/route.ts       # 🧠 backend ذكي: streaming + fallback للوكلاء + أخطاء عربية
│       └── models/route.ts     # 🔌 بروكسي GET {baseURL}/models (يتجاوز CORS)
├── components/
│   ├── Sidebar.tsx             # المحادثات + الثيم + الإعدادات
│   ├── ChatWindow.tsx          # useChat + تمرير ذكي + بطاقة خطأ + إعادة المحاولة
│   ├── ChatInput.tsx           # إدخال (Enter/Shift+Enter + إيقاف)
│   ├── MessageBubble.tsx       # فقاعة + كشف RTL
│   ├── Markdown.tsx            # جداول + نسخ كود (يعمل على الجوال)
│   └── SettingsModal.tsx      # مزود → ربط حقيقي → موديلات المزود → Free → حفظ
├── hooks/useConversations.ts   # إدارة المحادثات بلا stale-closure
└── lib/
    ├── types.ts                # الأنواع + DEFAULT_SETTINGS
    ├── settings.ts             # حفظ الإعدادات (LocalStorage)
    ├── storage.ts              # طبقة Repository — استبدلها بـ DB دون تغيير الكود
    └── utils.ts                # cn + كشف العربية + العناوين
```

---

## 🧪 الجاهزية للإنتاج

- ✅ `npx tsc --noEmit` — بدون أخطاء
- ✅ `npm run build` — ينجح (Next.js 14 + AI SDK v4 + `@ai-sdk/openai` v1 متوافقة)
- ✅ لا متغيرات غير مستخدمة تمنع البناء
- ✅ معالجة `try/catch` في كل مسار شبكة + مهلة 45 ثانية للوكلاء

## ☁️ التوسع إلى SaaS

1. **قاعدة البيانات:** نفّذ `ApiChatRepository` في `lib/storage.ts` ليستدعي `/api/conversations` — نفس الواجهة، صفر تغيير في المكونات.
2. **المصادقة:** أضف Auth.js واحمِ `/api/chat` بالجلسة.
3. **الفوترة:** Stripe + جدول `subscriptions` وحدّد الكوتا حسب الخطة.
4. **وكلاء متعددون:** خزّن عدة `AgentSettings` لكل مستخدم.

---

<div align="center">

**صُنع بـ ❤️ بـ Next.js + Vercel AI SDK**

</div>
