# 🧰 MyIP — صندوق أدوات IP أفضل

> [!NOTE]
> هذه ترجمة يحافظ عليها المجتمع، وملف README الإنجليزي هو المرجع الرسمي الوحيد، وقد تتأخر هذه الصفحة عن النسخة الإنجليزية.

<div align="center">

![IPCheck.ing Banner](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/gh_banner.png)

<a href="https://trendshift.io/repositories/5332" target="_blank"><img src="https://trendshift.io/api/badge/repositories/5332" alt="jason5ng32%2FMyIP | Trendshift" style="width: 250px; height: 55px;" width="250" height="55"/></a>

[![Mentioned in Awesome Self Hosted](https://awesome.re/mentioned-badge.svg)](https://github.com/awesome-selfhosted/awesome-selfhosted)

![GitHub Repo stars](https://img.shields.io/github/stars/jason5ng32/MyIP)
![GitHub forks](https://img.shields.io/github/forks/jason5ng32/myip)
![Docker Pulls](https://img.shields.io/docker/pulls/jason5ng32/myip)

[![Website](https://img.shields.io/website?url=https%3A%2F%2Fipcheck.ing&up_message=online&label=IPCheck.ing 'IPCheck.ing')](https://ipcheck.ing)
![PWA](https://img.shields.io/badge/PWA-Supported-blue)

![CodeQL](https://github.com/jason5ng32/MyIP/actions/workflows/github-code-scanning/codeql/badge.svg?branch=main)
![Docker Build and Push](https://github.com/jason5ng32/MyIP/actions/workflows/docker-image.yml/badge.svg?branch=main)
[![CI](https://github.com/jason5ng32/MyIP/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jason5ng32/MyIP/actions/workflows/ci.yml)

[English](README.md) | [简体中文](README_ZH.md) | [繁體中文](README_ZH-TW.md) | [Русский](README_RU.md) | [Français](README_FR.md) | [Português (BR)](README_PT-BR.md) | [Shqip](README_SQ.md) | [ไทย](README_TH.md) | [हिन्दी](README_HI.md) | [Türkçe](README_TR.md) | [Español](README_ES.md) | [日本語](README_JA.md) | [فارسی](README_FA.md) | [العربية](README_AR.md) | [বাংলা](README_BN.md)

صندوق أدوات IP مفتوح المصدر ومتكامل: البحث عن عنوان IP من مصادر متعددة، واختبارات الاتصال (connectivity tests)، وكشف تسرّب WebRTC وتسرّب DNS (DNS leak)، واختبار السرعة (speed test)، وأداة MTR، وفحوص الحجب (censorship checks)، و Whois، وغير ذلك — ويمكن استضافته ذاتيًا (self-hosting) بأمر Docker واحد.

👉 النسخة التجريبية: [https://ipcheck.ing](https://ipcheck.ing)

يمكنك حفظ النسخة التجريبية في المفضلة، أو نشر نسختك الخاصة.

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 الميزات

### 🪪 عنوان IP وهويتك

* 🛜 **بطاقات IP**: تكشف عنوانَي IPv4 و IPv6 الخاصَّين بك من عدة مصادر مستقلة جنبًا إلى جنب، مع الدولة والمنطقة والمدينة و ASN والمؤسسة المالكة للعنوان (organization) والتوقيت المحلي لعنوان IP.
* 🔍 **الاستعلام عن IP**: يعرض المعلومات التفصيلية نفسها لأي عنوان IP تريد معرفة المزيد عنه.
* 📸 **سجل اللقطات**: في كل مرة تُفتح فيها الصفحة الرئيسية، تُحفظ نتائج اختباراتها — معلومات IP، والاتصال، و WebRTC، واختبار تسرّب DNS، واختبار السرعة — في لقطة (snapshot). قارن بين أي لقطتين واقرأ الفروق سطرًا بسطر كما في مقارنة الشيفرة، وسمِّ اللقطات المهمة أو ثبّتها — وتُخزَّن في متصفحك فقط.
* 🖥️ **بصمة المتصفح (browser fingerprint)**: تحسب بصمة متصفحك بعدة طرق وتبيّن ما يسهّل التعرّف عليك.

### 🕵️ التسرّب والخصوصية

* 🚥 **كشف WebRTC**: يكشف عنوان IP الذي يظهر أثناء اتصالات WebRTC، بما في ذلك ما إذا كان تحصين الخصوصية في متصفحك مفعّلًا.
* 🛑 **اختبار تسرّب DNS**: يبيّن نقاط DNS التي تحلّ استعلاماتك، لتقدير خطر تسرّب DNS عند استخدام VPN أو وكيل (proxy).
* 🛡️ **اختبار حظر الإعلانات وأدوات التتبّع**: يفحص ما يحظره فعليًا مانع الإعلانات أو المتصفح أو مرشّح DNS أو VPN أو الموجّه — شبكات الإعلانات، وأدوات التحليلات، ومتتبّعات وسائل التواصل، ومراقبة الأخطاء، والقياس عن بُعد من الشركات المصنّعة للأجهزة، وسكربتات التتبّع، وإخفاء العناصر.
* 📋 **قائمة التحقق الأمني**: قائمة تحقق شخصية للأمن السيبراني من 258 بندًا في 12 مجالًا، ويُحفظ تقدّمك في متصفحك.

### 📡 اختبارات الشبكة

* 🚦 **فحص الاتصال**: يختبر إمكانية الوصول إلى ما يصل إلى 60 موقعًا من اختيارك، بنتائج تعتمد على أدنى زمن استجابة عبر عدة جولات — إضافةً إلى قوائم استيراد منتقاة، من حِزم الدول إلى الذكاء الاصطناعي ووسائل التواصل والبث والألعاب والتطوير وغيرها. وبناءً على النتائج، يبيّن لك ما إذا كان الوصول إلى الإنترنت العالمي متاحًا لك حاليًا.
* 🚀 **اختبار السرعة**: يقيس سرعة التنزيل والرفع وزمن الاستجابة مقابل شبكات الحافة.
* ⏱️ **اختبار زمن الاستجابة العالمي**: يرسل أوامر ping إلى هدفك من مجسّات منتشرة حول العالم — اختر الدول من بين جميع مجسّات Globalping المتاحة، مجمّعةً حسب القارة.
* 🚉 **اختبار MTR**: يشغّل MTR من مجسّات موزعة عالميًا لترى المسار الذي تسلكه الحزم فعليًا.
* 🚧 **فحص الحجب**: يبيّن أين يُحجب موقع ما حول العالم، وبأي وسيلة.
* 🚏 **اختبار قواعد الوكيل**: يتحقق من أن إعدادات القواعد في برنامج الوكيل لديك تعمل كما تقصد.

### 🔦 البحث والبنية التحتية

* 📟 **محلّل DNS**: يحلّ نطاقًا ما عبر عدة محلّلات في وقت واحد، مجمّعةً حسب الدولة — وسيلة سهلة لاكتشاف الاختطاف أو التلوّث.
* 📓 **بحث Whois**: يجري استعلامات Whois عن أسماء النطاقات وعناوين IP وأرقام AS.
* 🗄️ **البحث عن عنوان MAC**: يحدّد الجهة المصنّعة والتفاصيل الكامنة وراء العنوان الفعلي.
* 🧮 **حاسبة IP**: حسابات الشبكات الفرعية، وتحويل الصيغ، وتفاصيل واجهة IPv6 لأي عنوان IP أو بادئة أو نطاق أو قائمة، وتُحسب محليًا.
* 🧾 **استعلام IP بالجملة**: الصق قوائم عناوين IP أو سجلات الخوادم الخام (Nginx و Apache والجدار الناري و CDN…) لتحديد المواقع الجغرافية لجميع عناوينها دفعة واحدة.
* 🛰️ **معلومات ASN وطوبولوجيا الشبكات الأعلى (upstream topology)**: على كل بطاقة IP مباشرةً — تفاصيل AS، والإعلانات التاريخية لبادئة العنوان، ومسارات الشبكات الأعلى من ASN الخاص به وصولًا إلى العمود الفقري من المستوى الأول (Tier 1).
* 🛂 **ملف ASN**: الصورة الكاملة لأي AS — التسجيل مع سجل Whois الخام، والترتيب العالمي والحجم، وحركة البيانات وجودة الاتصال، ومواضع استخدام فضاء IPv4 الخاص به، وكل بادئة معلَنة مع حالة RPKI الخاصة بها، والشبكات الأعلى التي يتصل بها (upstreams) ونظرائه وعملائه، ونقاط تبادل الإنترنت ومراكز البيانات التي يتواجد فيها.
* 📶 **حالة الخدمات**: التوافر المباشر للخدمات المعروفة — Claude و OpenAI و GitHub و Cloudflare وغيرها — من صفحات حالتها الرسمية، مع الحوادث الأخيرة.

### ✨ المنصة

* 📤 **تقارير قابلة للمشاركة**: حوّل نتائج اختباراتك إلى تقرير تشخيصي — رابط للقراءة فقط ينتهي تلقائيًا، أو Markdown جاهز للذكاء الاصطناعي، أو JSON.
* ⌨️ **Curl API**: احصل على عنوان IP الخاص بك من الطرفية بأمر `curl` واحد.
* 🌍 **Earth Online**: لوحة تبثّ أحداث انقطاع الإنترنت العالمية لحظة وقوعها.
* 🌗 **الوضع الداكن**: يتبع إعدادات نظامك تلقائيًا، مع مفتاح للتبديل اليدوي.
* 📲 **PWA**: يمكن تثبيته كتطبيق على هاتفك وكتطبيق Chrome على حاسوبك المكتبي.
* ⚡ **اختصارات لوحة المفاتيح**: لكل وظيفة اختصار — اضغط `?` لعرض القائمة.
* 🔤 **لغات متعددة**: تتوفر الواجهة بـ 6 لغات، وإضافة لغتك تحتاج إلى حزمة ترجمة واحدة فقط.

## 📕 طريقة الاستخدام

### استخدام Docker

أمر واحد وتبدأ العمل:

```bash
docker run -d -p 18966:18966 --name myip --restart always jason5ng32/myip:latest
```

أو انقر على زر «Deploy with Docker» في أعلى هذه الصفحة.

### النشر في بيئة Node

تأكد من تثبيت Node.js، ثم استنسخ الشيفرة:

```bash
git clone https://github.com/jason5ng32/MyIP.git
cd MyIP
```

ثبّت المشروع وابنِه. يستخدم هذا المشروع pnpm، فإن لم يكن لديك فثبّته أولًا (يأتي npm مع Node، لذا يعمل هذا الأمر دائمًا):

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

شغّل المشروع:

```bash
pnpm start
```

سيعمل البرنامج على المنفذ 18966.

## ⚙️ الإعدادات

> [!IMPORTANT]
> **بيانات اعتماد MaxMind GeoLite2 مطلوبة.** فهي تشغّل تحديد الموقع الجغرافي لعناوين IP والبحث عن ASN، وبدونها يعيد مصدر MaxMind الخطأ 503. وهي مجانية: ← [إعداد MaxMind](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **المتغيّر `ALLOWED_DOMAINS` مطلوب عند استخدام نطاق حقيقي.** وهو قائمة السماح بأسماء المضيفين لواجهة API الخلفية (backend API)، وبدونه يتلقى كل طلب قادم من نطاق غير localhost الخطأ 403. ← [الوكيل العكسي والنطاقات](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e DATASET_AUTO_UPDATE="true" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

أما كل ما عدا ذلك — مفاتيح API الاختيارية، والأمان، والتسجيل، و Sentry، ونطاقات curl API — فمشروح في [مرجع متغيّرات البيئة](https://docs.ipcheck.ing/developer/reference/environment-variables).

## 📖 التوثيق

الأدلة الكاملة في مركز توثيق MyIP: **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [دليل المطوّر](https://docs.ipcheck.ing/developer) — النشر والإعداد والبنية والمساهمة
* [قاعدة المعرفة](https://docs.ipcheck.ing/knowledge-base) — طريقة استخدام كل أداة، وتشخيص الشبكة خطوة بخطوة، ومفاهيم الشبكات

## 🤝 المساهمة

المساهمات مرحَّب بها! نحتفظ بمجموعة منتقاة من المهام المناسبة للمبتدئين، لكل منها مسارات الملفات الدقيقة ومعايير القبول والاختبارات التي تقودك إلى بناء ناجح:

* 🏷️ [Good first issues](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue) — أضف محلّل DNS من بلدك، أو أضف قوائم مواقع منتقاة، أو ترجم ملف README إلى لغتك، أو حسّن الترجمات، وغير ذلك
* 🌐 [TRANSLATING.md](TRANSLATING.md) — اجعل الواجهة بلغتك: حزمة ترجمة وسطر واحد في السجل، و**الترجمة الجزئية طلب دمج أول مرحَّب به**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md) — الإعداد والأعراف وكيف تسير طلبات الدمج (استهدف الفرع `dev`)

## 👩🏻‍💻 الاستخدام المتقدم

<details>
<summary>قواعد الوكيل للتحقق من عنوان IP الحقيقي وعنوان IP الوكيل في وقت واحد</summary>

إذا كنت تستخدم وكيلًا للوصول إلى الإنترنت، ففكّر في إضافة هذه القاعدة إلى إعدادات الوكيل لديك (وعدّلها بحسب العميل الذي تستخدمه). يتيح لك هذا الإعداد فحص عنوان IP الحقيقي وعنوان IP عند استخدام الوكيل:

```ini
# IP Testing
IP-CIDR,1.0.0.2/32,Proxy,no-resolve
IP-CIDR6,2606:4700:4700::1111/128,Proxy,no-resolve
DOMAIN,4.ipcheck.ing,DIRECT
DOMAIN,6.ipcheck.ing,DIRECT
# Rule Testing
DOMAIN,ptest-1.ipcheck.ing,Proxy1
DOMAIN,ptest-2.ipcheck.ing,Proxy2
DOMAIN,ptest-3.ipcheck.ing,Proxy3
DOMAIN,ptest-4.ipcheck.ing,Proxy4
DOMAIN,ptest-5.ipcheck.ing,Proxy5
DOMAIN,ptest-6.ipcheck.ing,Proxy6
DOMAIN,ptest-7.ipcheck.ing,Proxy7
DOMAIN,ptest-8.ipcheck.ing,Proxy8
DOMAIN,ptest-9.ipcheck.ing,Proxy9
DOMAIN,ptest-10.ipcheck.ing,Proxy10
DOMAIN,ptest-11.ipcheck.ing,Proxy11
DOMAIN,ptest-12.ipcheck.ing,Proxy12
```

</details>

## 💖 الرعاة والداعمون

MyIP مجاني ومفتوح المصدر، لكنه يعمل على خوادم ومصادر بيانات وخدمات حقيقية. وهذه الشركات تساعد على إبقائه كذلك، وكلها تقدّم منتجات جيدة.

**الرعاة**

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>** — واجهة خلفية بلا خوادم تدعم التفرّع، مخصّصة للتطبيقات والوكلاء، ومبنية على Lakebase Postgres مع Auth و Object Storage و Realtime و Functions و AI Gateway.

<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4"><img src="https://res.ipcheck.ing/img/proxyseller_sps.png" alt="Proxy-Seller" height="50" /></a><br />
↳ **<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4">Proxy-Seller</a>** — تقدّم خوادم وكيلة خاصة بعناوين IPv4/IPv6 من الأنواع السكنية والمحمولة (4G/5G/LTE) و ISP ومراكز البيانات مع دعم HTTP(S) و SOCKS5، وأكثر من 47 مليون عنوان IP سكني في أكثر من 220 موقعًا، واستهدافًا دقيقًا بحسب الدولة والمدينة ومزوّد خدمة الإنترنت، ونسبة توافر 99.7%، ودعمًا على مدار الساعة طوال أيام الأسبوع. يمكن لمستخدمي MyIP استخدام رمز الخصم `CHECKINGIP15` للحصول على خصم 15%.

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>** — خوادم KVM افتراضية عالية الأداء بمواقع عالمية واتصال سريع، مع عناوين IPv4 و IPv6 مشمولة.

----

**الداعمون**

يزوّد الداعمون MyIP بخدمات أو أرصدة مجانية للأدوات والبنية التحتية التي يعتمد عليها المشروع. شكرًا لدعمكم المصادر المفتوحة.

| الداعم | ما يقدّمه |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>شبكة عالمية لشبكات توصيل المحتوى والأمان و DNS والتطبيقات عديمة الخوادم.</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>منظمة غير ربحية في جامعة ولاية أوريغون تعمل على النهوض بتقنيات المصادر المفتوحة.</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>مراقبة التطبيقات مع تتبّع الأخطاء والتتبّع الموزّع وإعادة تشغيل الجلسات.</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>واجهة API وقواعد بيانات لمعلومات IP لتحديد الموقع الجغرافي و ASN وكشف VPN وإساءة الاستخدام.</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>واجهة API لتحديد الموقع الجغرافي لعناوين IP مع كشف الوكلاء و VPN والاستضافة، إضافةً إلى استعلام Whois عن النطاقات.</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>مراجعة شيفرة بالذكاء الاصطناعي تفهم قاعدة الشيفرة بأكملها.</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>مراجعة شيفرة بالذكاء الاصطناعي تلتقط الأخطاء قبل أن تصل إلى الإنتاج.</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>منصة توثيق للفرق التقنية.</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>مدير كلمات مرور وإدارة أسرار للأفراد والفرق.</sub> |

هل ترغب في رعاية MyIP؟ [كن راعيًا](https://github.com/sponsors/jason5ng32)

## 📄 الترخيص

[AGPL-3.0](LICENSE) © Jason Ng
