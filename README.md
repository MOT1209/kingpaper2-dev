# King Territory 🏰

لعبة احتلال أراضٍ (Territory Capture) بأسلوب `.io` تعمل في المتصفح، مستوحاة من لعبة Paper.io 2 لكن بأصول أصلية 100%.

![King Territory](https://img.shields.io/badge/status-Phase%201%20Complete-green)
![License](https://img.shields.io/badge/license-MIT-blue)
![Vite](https://img.shields.io/badge/built%20with-Vite-646CFF)

---

## 🎮 مميزات المرحلة 1 (مكتملة)

- **لاعب بشري + 7 بوتات** مع ذكاء اصطناعي بسيط
- **نظام حركة سلس** مع معدل دوران محدود (TURN_RATE)
- **نظام المسار (Trail)** مع خوارزمية Bresenham لعدم تفويت أي خلية
- **4 قواعد موت**: الجدار، الاصطدام الذاتي، قطع المسار، اصطدام وجهاً لوجه
- **استيلاء بالمناطق (Flood Fill)** - خوارزمية BFS محسنة
- **رسم طبقي**: مناطق (50% شفافية) → مسارات → لاعبين
- **كاميرا ذكية**: تتبع سلس + تكبير حسب المنطقة المملوكة
- **HUD مباشر**: نسبة مئوية لكل لاعب
- **دعم RTL عربي** مع خط Cairo
- **التحكم**: WASD / الأسهم + Space للاستيلاء
- **اختبارات آلية**: 5 اختبارات قبول تمر بنجاح (Vitest)

---

## 🚀 التشغيل السريع

```bash
# استنساخ المشروع
git clone https://github.com/udhwv2073-cmd/kingpaper2.git
cd kingpaper2

# تثبيت التبعيات
npm install

# تطوير مع إعادة تحميل ساخنة
npm run dev

# تشغيل الاختبارات
npm test

# بناء للإنتاج
npm run build

# معاينة البناء
npm run preview
```

يفتح على: **http://localhost:5173**

---

## 🎯 التحكم

| مفتاح | إجراء |
|--------|--------|
| `W` / `↑` | لأعلى |
| `S` / `↓` | لأسفل |
| `A` / `←` | لليسار |
| `D` / `→` | لليمين |
| `Space` | استيلاء (عند الوقوف داخل منطقتك) |

---

## 📁 هيكل المشروع

```
kingpaper2/
├── index.html              # واجهة RTL عربية
├── vite.config.js          # إعدادات Vite + Vitest
├── package.json
├── .gitignore
├── LICENSE                 # رخصة MIT
├── README.md
├── src/
│   ├── main.js             # نقطة الدخول، حلقة اللعبة، الإدخال، الرسم
│   └── core/
│       ├── config.js       # جميع الثوابت القابلة للتعديل
│       ├── World.js        # الشبكة: owner[], trail[], trailOrder[], players Map
│       ├── Player.js       # فئة اللاعب (الموقع، الزاوية، المسار، الإحصائيات)
│       └── rules.js        # المنطق الأساسي
│           ├── onEnterCell()    # معالجة دخول خلية
│           ├── capture()        # Flood Fill للاستيلاء
│           ├── kill()           # قواعد الموت الـ 4
│           ├── checkHeadOn()    # اصطدام وجهاً لوجه
│           └── updatePlayer()   # الحركة والتوجيه
├── tests/
│   └── rules.test.js       # 5 اختبارات قبول (Vitest)
└── dist/                   # بناء الإنتاج (بعد npm run build)
```

---

## ⚙️ الإعدادات القابلة للتعديل (`src/core/config.js`)

```javascript
export const CONFIG = {
  MAP_W: 160,           // عرض الخريطة بالخلايا
  MAP_H: 160,           // ارتفاع الخريطة بالخلايا
  CELL_PX: 12,          // بكسل لكل خلية
  TICK_HZ: 60,          // تيكات في الثانية
  PLAYER_SPEED: 7.5,    // خلايا/ثانية
  TURN_RATE: Math.PI * 2.2,  // راديان/ثانية (أقصى توجيه)
  SPAWN_RADIUS: 3,      // نصف قطر المنطقة الابتدائية
  SAFE_TRAIL_TAIL: 3,   // خلايا المسار الآمن من الخلف
  HEAD_HIT_DIST: 0.8,   // مسافة الاصطدام وجهاً لوجه
  BOT_COUNT: 7,         // عدد البوتات
  RESPAWN_BOTS: true,   // إعادة ظهور البوتات
  ZOOM_MIN: 0.55,       // أدنى تكبير
  ZOOM_MAX: 1.0,        // أعلى تكبير
  COLORS: [...]         // 8 ألوان للاعبين
}
```

---

## 🧪 الاختبارات

```bash
npm test
```

| اختبار | وصف |
|---------|------|
| `player can move and leave trail` | الحركة تترك مساراً |
| `self-collision when running over own recent trail` | موت عند لمس المسار القديم |
| `kill other player when cutting their trail` | قطع مسار الخصم يقتله |
| `head-on collision when two players meet` | اصطدام وجهاً لوجه |
| `wall collision kills player` | الاصطدام بالجدار يقتل |

---

## 🗺️ خارطة الطريق (حسب الدليل)

| مرحلة | الميزة | حالة |
|--------|--------|------|
| **Phase 1** | Core gameplay (الحركة، المسار، الاستيلاء، الموت، الرسم، 7 بوتات) | ✅ مكتملة |
| **Phase 2** | Touch Joystick (عصا تحكم للجوال) | ⏳ قادمة |
| **Phase 2** | Bot AI محسن (Home/Expand/Attack/Return states) | ⏳ قادمة |
| **Phase 3** | Skins System (ألوان، أنماط، عيون، أسعار، فتح) | ⏳ قادمة |
| **Phase 3** | Game Over / Victory Screens | ⏳ قادمة |
| **Phase 3** | Audio (Web Audio API) | ⏳ قادمة |
| **Phase 4** | Multiplayer (Node.js + WebSocket، 20 tick/s) | ⏳ قادمة |

---

## 🛠️ التقنيات

- **Vite** - أداة بناء سريعة
- **Vanilla JavaScript (ES Modules)** - بدون إطار عمل
- **HTML5 Canvas 2D** - رسم عالي الأداء
- **Vitest** - اختبارات وحدة سريعة
- **Google Fonts (Cairo)** - خط عربي جميل

---

## 📜 الرخصة

هذا المشروع مرخص تحت رخصة **MIT** - راجع ملف [LICENSE](LICENSE) للتفاصيل.

---

## 🤝 المساهمة

1. افتح Issue للنقاش
2. افتح PR من فرع `feat/اسم-الميزة`
3. تأكد من مرور الاختبارات (`npm test`)
4. لا تدفع مباشرة إلى `main`

---

## 📞 التواصل

**King Game** - [kinggame.dpdns.org/games/territory](https://kinggame.dpdns.org/games/territory)

---

*صنع بـ ❤️ لفريق King Game*
