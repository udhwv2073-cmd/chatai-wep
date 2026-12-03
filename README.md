<div dir="rtl" align="right">

<div align="center" style="background:#212121;border:1px solid #333;border-radius:16px;padding:32px 24px;margin-bottom:24px">

# 🤖 AI Chat — مساعدك الذكي

<p style="color:#a3a3a3;font-size:15px">
تجربة ChatGPT كاملة، بأي مزود تريده — بث حي، مقارنة موديلين، مرفقات، وعناوين تلقائية
</p>

<p>
<img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js" alt="Next.js" />
<img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Vercel_AI_SDK-v4-000?logo=vercel" alt="AI SDK" />
<img src="https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss" alt="Tailwind" />
<img src="https://img.shields.io/badge/highlight.js-11-059669" alt="highlight.js" />
<img src="https://img.shields.io/badge/License-Private-red" alt="License" />
</p>

<p>
<a href="#-التشغيل-السريع">🚀 التشغيل السريع</a> •
<a href="#-الربط-بالخطوات">⚙️ الربط</a> •
<a href="#-المزودون-المدعومون">🤖 المزودون</a> •
<a href="#-لغة-التصميم-من-الصفحة">🎨 التصميم</a> •
<a href="#-هيكل-المشروع">🏗️ الهيكل</a>
</p>

</div>

## ✨ المزايا

<table dir="rtl">
<tr>
<td width="50%">

### 💬 دردشة ببث حي
Streaming كلمة-كلمة عبر Vercel AI SDK مع `experimental_throttle: 50` لمنع حلقة `Maximum update depth`، زر ⏹ إيقاف، وإعادة المحاولة — والخانة **تُمسح فور الإرسال** وتُسترجع عند الفشل.

</td>
<td width="50%">

### ⚖️ مقارنة موديلين
نفس السؤال لموديلين معاً، مع 💾 حفظ المقارنة كمحادثة، ⬇️ تصدير MD، و📋 نسخ العمود — مفيد لاختيار الأفضل قبل التثبيت.

</td>
</tr>
<tr>
<td>

### 📎 مرفقات ذكية
صور تُضغط في المتصفح (حتى 1280px) وتُرسل للرؤية البصرية، وملفات نصية (`.txt/.md/.json/.csv` حتى 200KB) تُضمَّن في السؤال — بحد 3/رسالة وحارس 15MB.

</td>
<td>

### 🔌 اختبار ربط حقيقي
زر واحد يجلب `GET {baseURL}/models` الفعلية من مزودك — لا بيانات وهمية — مع 🎁 فلتر المجانية وبحث عربي الاتجاه.

</td>
</tr>
<tr>
<td>

### 🧠 عناوين تلقائية + توكنز
طلب خفيف واحد (`maxTokens: 30`) يولّد عنوان 3–6 كلمات بعد أول رد (يتجاهل إعادة تسميتك اليدوية)، وعدّاد يعرض مجموع توكنز المحادثة من `usage` الحقيقي.

</td>
<td>

### 🛡️ متانة وأخطاء عربية
`try/catch` شامل، حالات `400/401/404/429/502/413` صحيحة، رسائل عربية بدل تعليق التطبيق، وحارس SSRS للميتاداتا السحابية.

</td>
</tr>
<tr>
<td>

### 📁 تنظيم كامل
مجلدات بقائمة داخل الصفحة، تثبيت، بحث `Ctrl+K`، بحث داخل المحادثة `Ctrl+F` مع تمييز وتنقل، تصدير MD/JSON، نسخة احتياطية واستيراد.

</td>
<td>

### 🎨 كود ملوّن وتقييم
تلوين `highlight.js` (12 لغة، ثيمان فاتح/داكن، خام أثناء البث لسرعة التوكنز) + زر نسخ لكل كتلة، وتقييم 👍👎 يُحفظ محلياً.

</td>
</tr>
</table>

---

## 🎨 لغة التصميم (من الصفحة)

> نفس القيم المستخدمة فعلياً في `app/globals.css` و`tailwind.config.ts` — أي مكوّن جديد يجب أن يلتزم بها.

| الدور | القيمة | العينة |
|---|---|---|
| خلفية الداكن | `#212121` | <span>⬛</span> `dark:bg-[#212121]` |
| الشريط الجانبي | `#171717` / `#f9f9f9` | الشريط يميناً في RTL |
| حقل الإدخال | `#2f2f2f` | `dark:bg-[#2f2f2f]` |
| اللمسة الأساسية | `emerald-600` `#059669` | الأزرار، التثبيت، الـ Free |
| التحذير | `amber-500` | محادثة طويلة (80 رسالة)، كوتا 80% |
| الخطأ | `red-500/600` | بطاقة الخطأ + إعادة المحاولة |
| الخط | `Noto Sans Arabic` ‏‏‎15px / ارتفاع 7‎ | `text-[15px] leading-7` |
| الفقاعة | `rounded-2xl` — المستخدم `bg-zinc-200 / white/10` | الأزرار شريط عائم خارجها |
| الكود | `highlight.js` — فاتح نهاراً / داكن ليلاً | ترويسة بلغة + زر نسخ |

**قواعد الاتجاه:** الصفحة `<html dir="rtl">` — العربي `rtl`، والروابط/المفاتيح/أسماء الموديلات/الأرقام/الكود `ltr` دائماً.

---

## 🚀 التشغيل السريع

```bash
npm install
npm run dev      # افتح http://localhost:3000 (أو 3002 حسب المنفذ)
```

> المفتاح اختياري في `.env` (`OPENAI_API_KEY` للـ Base الرسمي فقط) — ويمكنك إدخاله من زر ⚙️ الإعدادات في الشريط الجانبي.
>
> ⚠️ **ملاحظة عن المحلي:** روابط `localhost` (Ollama / LM Studio) تعمل فقط عند تشغيل التطبيق على جهازك (`npm run dev`) — النسخ المنشورة على الإنترنت لا تصل إلى جهازك.

```bash
npm run build    # فحص الإنتاج ✅ (يفحص الأنواع تلقائياً)
npm start        # تشغيل الإنتاج
```

---

## ⚙️ الربط بالخطوات

1. افتح ⚙️ **الإعدادات** من الشريط الجانبي
2. اختر المزود (يعبّئ `Base URL` تلقائياً)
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

## ⌨️ الاستخدام اليومي

| الاختصار / الزر | ماذا يفعل |
|---|---|
| `Enter` / `Shift+Enter` | إرسال / سطر جديد — المسح فوري والاسترجاع تلقائي عند الفشل |
| `Ctrl+K` | بحث المحادثات |
| `Ctrl+F` | بحث داخل المحادثة مع عدّاد n/m وتنقل |
| `Ctrl+Shift+O` | محادثة جديدة |
| 📁 زر المجلد | قائمة داخل الصفحة: المجلدات + جديد + إزالة (بلا `prompt`) |
| ⭐ بطاقات البرومبت | احفظ ما في الحقل كبطاقة بضغطة |
| ⏹ إيقاف التوليد | يحل محل زر الإرسال أثناء البث |
| ↓ تحذير الـ 80 | محادثة طويلة؟ ابدأ جديدة وانسخ الخلاصة |

**التخزين محلي:** `ai-chat:conversations:v1` و`ai-chat:agent-settings:v1` — مع عدّاد كوتا (~5MB) وتنبيه 80% وحدث `ai-chat:quota-exceeded`. لا تُغيَّر المفاتيح دون ترحيل.

---

## 🏗️ هيكل المشروع

```
ai-chat-saas/
├── app/
│   ├── layout.tsx              # <html dir="rtl"> + ThemeProvider (ليلي افتراضي)
│   ├── page.tsx                # تجمع Sidebar + Chat + Settings + العنوان التلقائي
│   ├── globals.css             # الثيم: markdown + typing-caret + ثيما hljs
│   └── api/
│       ├── chat/route.ts       # 🧠 streaming + مسار الوكلاء + أخطاء JSON عربية + حارس 15MB
│       └── models/route.ts     # 🔌 بروكسي GET {baseURL}/models (يتجاوز CORS) بحالات صحيحة
├── components/
│   ├── Sidebar.tsx             # المحادثات + مجلدات + بحث + نسخ احتياطي + كوتا
│   ├── ChatWindow.tsx          # useChat (throttle) + حفظ debounce + توكنز + عنوان تلقائي
│   ├── CompareView.tsx         # مقارنة موديلين: حفظ/تصدير/نسخ العمود
│   ├── ChatInput.tsx           # إدخال + مرفقات + عدّاد المحادثة
│   ├── MessageBubble.tsx       # فقاعة عائمة الأزرار + تقييم 👍👎
│   ├── Markdown.tsx            # highlight.js (12 لغة، memo، خام أثناء البث)
│   └── SettingsModal.tsx      # مزود → ربط حقيقي → موديلات → Free → حفظ
├── hooks/useConversations.ts   # إدارة المحادثات + autoTitleConversation (يحترم اليدوي)
├── lib/
│   ├── types.ts                # الأنواع + DEFAULT_SETTINGS + MessageAttachment
│   ├── tokens.ts               # تقدير التوكنز والتكلفة
│   ├── prompts.ts              # مكتبة البرومبتات
│   ├── images.ts               # ضغط الصور + قراءة النصية (MAX_ATTACHMENTS=3)
│   ├── feedback.ts             # تقييم الردود (ai-chat:feedback:v1)
│   ├── settings.ts             # حفظ الإعدادات
│   ├── storage.ts              # طبقة Repository — استبدلها بـ DB دون تغيير الكود
│   └── utils.ts                # cn + كشف العربية + العناوين
├── report.html                 # 📊 تقرير المراجعة (محلي — غير منشور للعموم)
└── .eslintrc.json              # قواعد next/core-web-vitals (npm run lint)
```

---

## 🧪 الجاهزية للإنتاج

- ✅ `npx tsc --noEmit` — بدون أخطاء
- ✅ `npm run build` — ينجح (Next.js 14 + AI SDK v4 + `@ai-sdk/openai` v1 متوافقة)
- ✅ معالجة `try/catch` في كل مسار شبكة + مهلة 45 ثانية للوكلاء
- 🔍 فحص بصري مطلوب: ليلي/نهاري + عرض 375px (الشريط drawer، الخانة فوق الكيبورد)

## ☁️ التوسع إلى SaaS

1. **قاعدة البيانات:** نفّذ `ApiChatRepository` في `lib/storage.ts` ليستدعي `/api/conversations` — نفس الواجهة، صفر تغيير في المكونات.
2. **المصادقة:** أضف Auth.js واحمِ `/api/chat` بالجلسة.
3. **الفوترة:** Stripe + جدول `subscriptions` وحدّد الكوتا حسب الخطة.
4. **وكلاء متعددون:** خزّن عدة `AgentSettings` لكل مستخدم.

---

<div align="center" style="background:#171717;border:1px solid #333;border-radius:12px;padding:16px;margin-top:24px">

**صُنع بـ ❤️ بـ Next.js + Vercel AI SDK** — الداكن `#212121` والزمردي `#059669`

</div>

</div>
