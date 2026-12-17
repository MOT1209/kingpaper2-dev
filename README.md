<div align="center">

# 🏰 King Territory

**لعبة .io بأسلوب Paper.io 2 — احتلال مناطق، قطع آثار، ذكاء اصطناعي، ونظام جلود غني**

[![Deploy](https://github.com/udhwv2073-cmd/kingpaper2/actions/workflows/deploy.yml/badge.svg)](https://github.com/udhwv2073-cmd/kingpaper2/actions/workflows/deploy.yml)
[![Tests](https://img.shields.io/badge/tests-12%2F12%20passing-blue)](https://github.com/udhwv2073-cmd/kingpaper2/tree/main/tests)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.4.0-orange)](https://github.com/udhwv2073-cmd/kingpaper2/releases)

## 🎮 [العب الآن ← udhwv2073-cmd.github.io/kingpaper2](https://udhwv2073-cmd.github.io/kingpaper2/)

**تعمل مباشرة في المتصفح — كمبيوتر وجوال، بدون تثبيت**

[📋 **خطة التطوير**](PLAN.md) · [🐛 **الإبلاغ عن خطأ**](https://github.com/udhwv2073-cmd/kingpaper2/issues) · [💡 **طلب ميزة**](https://github.com/udhwv2073-cmd/kingpaper2/issues/new)

</div>

---

## ✨ المميزات

| ميزة | حالة | وصف |
|--------|------|------|
| 🎯 **احتلال ذكي** | ✅ | Flood-fill محسّن بـ Bounding Box |
| 🤖 **بوتات بذكاء اصطناعي** | ✅ | 4 حالات: HOME / EXPAND / ATTACK / RETURN |
| 🎮 **تحكم موحد** | ✅ | لوحة مفاتيح + عصا لمس + ماوس |
| 🎨 **نظام جلود** | ✅ | 30 جلد، 5 فئات، 3 حزم، فتح تلقائي |
| 💰 **اقتصاد داخلي** | ✅ | عملات من الاستيلاء والقتل |
| 🏁 **شاشة نتائج** | ✅ | مركز، إحصائيات، عملات، إعادة لعب |
| 🔊 **صوتيات** | ✅ | Web Audio API — مؤثرات وموسيقى بدون ملفات (`M` للكتم) |
| 📷 **كاميرا تتبع** | ✅ | تتبع اللاعب بسلاسة مع تكبير مناسب للجوال |
| 🏆 **شرط الفوز** | ✅ | امتلك 50% من الخريطة |
| 🌐 **نشر تلقائي** | ✅ | GitHub Pages عند كل تحديث لـ `main` |
| ✨ **جسيمات** | 📋 | تأثيرات بصرية (مخطط) |

---

## 🎮 طريقة اللعب

| إجراء | لوحة مفاتيح | لمس | ماوس |
|--------|-------------|-----|------|
| **الحركة** | `WASD` / `←↑→↓` | عصا يسار | تحريك مؤشر |
| **استيلاء** | `Space` (تلقائي عند العودة للأرض) | زر يمين | نقر يمين |
| **كتم الصوت** | `M` | — | — |
| **تصحيح AI** | `I` | — | — |

**الهدف**: امتلك **50%** من الخريطة! اخرج من أرضك وارجع إليها لتستولي على المساحة المحاطة، واقطع خطوط المنافسين — لكن انتبه: إذا قُطع خطك قبل أن ترجع تخسر.

---

## 🏗️ البنية التقنية

```
src/
├── core/           # منطق اللعبة الأساسي
│   ├── config.js   # ثوابت اللعبة
│   ├── World.js    # شبكات الملكية/الآثار
│   ├── Player.js   # كيان اللاعب
│   └── rules.js    # قواعد: احتلال، تصادم، قطع
├── ai/             # ذكاء اصطناعي البوتات
│   └── BotAI.js    # آلة حالات 4-حالات
├── render/         # الرسم
│   └── skins.js    # رسم الجلود والأنماط
├── input/          # الإدخال
│   └── Input.js    # عصا لمس + لوحة مفاتيح موحدة
├── ui/             # واجهة المستخدم
│   └── skins.js    # مدير الجلود، عملات، إحصائيات
├── data/           # بيانات ثابتة
│   └── skins.json  # 30 جلد + حزم + شروط فتح
├── audio/          # صوتيات Web Audio
│   └── Sfx.js
└── main.js         # حلقة اللعبة، تهيئة
```

### المكدس التقني
- **Runtime**: HTML5 Canvas 2D + Vanilla JS (ES Modules)
- **بناء**: Vite 8 — HMR سريع، بناء إنتاجي محسّن
- **اختبارات**: Vitest 5 — 12 اختبار وحدة للقواعد الأساسية
- **أداء**: رسم الخلايا الظاهرة فقط، Uint8Array للذاكرة
- **دعم**: RTL عربي كامل، متجاوب موبايل/ديسكتوب

---

## 🚀 بداية سريعة

```bash
# استنساخ
git clone https://github.com/udhwv2073-cmd/kingpaper2.git
cd kingpaper2

# تثبيت التبعيات
npm install

# تطوير (HMR على المنفذ 5173)
npm run dev

# تشغيل الاختبارات
npm test

# بناء إنتاجي
npm run build

# معاينة البناء
npm run preview
```

> **ملاحظة**: على Windows، استخدم `--bypass-lock` إذا واجهت قفل Vite:
> `npx vite --bypass-lock`

---

## 🧪 الاختبارات

```bash
npm test
```

```
tests/rules.test.js        (5)  احتلال، تصادم ذاتي، قطع آثار، تصادم وجهي، عبور الخلايا
tests/regressions.test.js  (7)  منع الانهيار، أرض البداية، عدم مسح أراضي الآخرين،
                                تطابق العدّاد، القتل، أول حركة، الإقصاء عند فقد الأرض

Tests  12 passed (12)
```

تُشغَّل الاختبارات تلقائياً قبل كل نشر — إذا فشل اختبار لا تُنشر النسخة.

---

## 📦 البناء الإنتاجي

```bash
npm run build
```

الناتج في مجلد `dist/` بمسارات نسبية، فيعمل على أي استضافة.

### 🌐 النشر (GitHub Pages)

يُنشر الموقع تلقائياً عبر [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) عند كل `push` إلى `main`:

1. `npm ci` ← 2. `npm test` ← 3. `npm run build` ← 4. رفع `dist/` إلى Pages

🔗 **الرابط**: [https://udhwv2073-cmd.github.io/kingpaper2/](https://udhwv2073-cmd.github.io/kingpaper2/)

> للنشر اليدوي: **Actions ← Deploy to GitHub Pages ← Run workflow**

------|------|---------------|
| `index.html` | 1.77 kB | 0.90 kB |
| `index-*.js` | 43.78 kB | **13.96 kB** |

---

## 🎨 نظام الجلود

### الفئات (30 جلد إجمالي)

| فئة | عدد | أمثلة |
|------|-----|--------|
| **Body** | 9 | افتراضي، أحمر، ذهبي ✨، قوس قزح 🌈 |
| **Pattern** | 5 | خطوط، نقاط، سداسي، نبض |
| **Eyes** | 7 | عادية، غاضبة 😠، نظارة 😎، قلوب 💖 |
| **Trail** | 5 | خط، متقطع، توهج ✨، جسيمات ✨، قزحي 🌈 |
| **Death** | 4 | تلاشي، انفجار 💥، تحطم 💎، شبح 👻 |

### الحزم (خصومات)
- **مبتدئ** — 250 💰 (خصم 30%)
- **ملكية** — 1,200 💰 (خصم 40%)
- **أسطورية** — 3,000 💰 (خصم 25%)

### الفتح التلقائي
| جلد | شرط |
|------|-------|
| ذهبي | منطقة إجمالية 5,000 |
| بنفسجي | 50 قتل |
| قوس قزح | 10 انتصارات |
| نظارة | 30 قتل |
| شبح موت | 50 موتة |

---

## 🤖 ذكاء اصطناعي البوتات

```mermaid
stateDiagram-v2
    [*] --> HOME
    HOME --> EXPAND: خلايا غير مملوكة قريبة
    HOME --> RETURN: خطر (مسار نشط + خارج المنطقة)
    EXPAND --> ATTACK: عدو ضعيف مرئي
    EXPAND --> RETURN: خطر
    ATTACK --> RETURN: صحة منخفضة / لا أهداف
    ATTACK --> EXPAND: لا أهداف
    RETURN --> HOME: وصل للمنطقة
    RETURN --> EXPAND: منطقة آمنة + فرص توسع
```

**نظام القرار**: تقييم مرجح كل 30 تيك، RETURN بأولوية 3.0 للسلامة.

---

## 📱 دعم الموبايل

- ✅ عصا تحكم افتراضية يسار (سحب سلس 60fps)
- ✅ زر استيلاء يمين مع أنيميشن ضغطة
- ✅ منع قائمة سياق، تمرير، تكبير غير مرغوب
- ✅ `touch-action: none` للاستجابة الفورية
- ✅ واعي RTL (العربية)
- ✅ دعم ماوس للاختبار على ديسكتوب

---

## 🛣️ خارطة الطريق

| مرحلة | الميزة | هدف |
|--------|--------|------|
| **2.4** | 🔊 صوتيات ✅ | Web Audio API، صفر ملفات |
| **2.5** | ✨ جسيمات | قتل، استيلاء، موت |
| **2.6** | 🏠 قائمة رئيسية | اختيار جلد، إحصائيات، إعدادات |
| **3.1** | 🔄 CI/CD ✅ | GitHub Actions + GitHub Pages |
| **3.2** | 🌐 PWA | تثبيت، أوفلاين |
| **3.3** | 🏆 لوحات ترتيب | متصدرين عالميين |

راجع [PLAN.md](PLAN.md) للخطة التفصيلية.

---

## 🤝 المساهمة

1. Fork المستودع
2. أنشئ فرع ميزة: `git checkout -b feat/amazing-feature`
3. اكتب الكود + اختبارات
4. تأكد من مرور `npm test` و `npm run build`
5. افتح Pull Request

---

## 📄 الترخيص

**MIT License** — راجع [LICENSE](LICENSE) للتفاصيل.

---

## 👑 الاستوديو والمطور

<div align="center">

### **King Studio** 👑

**مطور**: **Rashid**

[![GitHub](https://img.shields.io/badge/GitHub-udhwv2073--cmd-181717?logo=github)](https://github.com/udhwv2073-cmd)
[![Repository](https://img.shields.io/badge/Repo-kingpaper2-blue?logo=github)](https://github.com/udhwv2073-cmd/kingpaper2)

> صُنع بـ ❤️ في King Studio

</div>

---

## 🙏 شكر وتقدير

- **Paper.io 2** — الإلهام الأساسي
- **Vite** — أداة بناء فائقة السرعة
- **Vitest** — اختبارات بلا ألم
- **Canvas API** — رسم 2D أصلي
- **Web Audio API** — صوتيات بدون ملفات

---

<div align="center">

**[🎮 العب الآن](https://udhwv2073-cmd.github.io/kingpaper2/)** · **⭐ إذا أعجبتك اللعبة، ضع نجمة على المستودع!**

[⬆ العودة للأعلى](#-king-territory)

</div>