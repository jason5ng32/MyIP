# 🧰 MyIP — جعبه‌ابزار پیشرفته IP

> [!NOTE]
> این ترجمه با مشارکت جامعه نگهداری می‌شود؛ README انگلیسی تنها مرجع رسمی است و ممکن است این صفحه از نسخه انگلیسی عقب‌تر باشد.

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

جعبه‌ابزار جامع و متن‌باز IP: استعلام IP از چند منبع، آزمون دسترسی شبکه، تشخیص نشت WebRTC و DNS، تست سرعت، MTR، بررسی محدودیت دسترسی، Whois و ابزارهای دیگر؛ قابل نصب روی سرور شخصی با یک دستور Docker.

👉 نسخه نمایشی: [https://ipcheck.ing](https://ipcheck.ing)

می‌توانید نسخه نمایشی را نشانک‌گذاری کنید یا نمونه شخصی خودتان را راه‌اندازی کنید.

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 امکانات

### 🪪 IP و هویت شبکه شما

* 🛜 **کارت‌های IP**: نمایش هم‌زمان IPv4 و IPv6 از چند منبع مستقل، همراه با کشور، منطقه، شهر، ASN، سازمان و منطقه زمانی IP.
* 🔍 **استعلام IP**: دریافت همین جزئیات برای هر IP دلخواه.
* 📸 **تاریخچه گزارش‌ها**: با باز کردن صفحه اصلی، نتایج آزمون‌های IP، دسترسی، WebRTC، نشت DNS و سرعت به شکل گزارش لحظه‌ای ذخیره می‌شوند. دو گزارش را انتخاب کنید و تفاوت‌ها را مانند diff کد سطر به سطر بخوانید؛ گزارش‌های مهم را نام‌گذاری یا سنجاق کنید. داده‌ها فقط در مرورگر ذخیره می‌شوند.
* 🖥️ **اثر انگشت مرورگر**: محاسبه اثر انگشت مرورگر با چند روش و نمایش ویژگی‌هایی که به شناسایی شما کمک می‌کنند.

### 🕵️ نشت اطلاعات و حریم خصوصی

* 🚥 **تشخیص WebRTC**: نمایش IP آشکارشده در ارتباط WebRTC و بررسی وضعیت سخت‌سازی حریم خصوصی مرورگر.
* 🛑 **آزمون نشت DNS**: نمایش مقصدهای DNS پاسخ‌دهنده به درخواست‌ها برای ارزیابی احتمال نشت هنگام استفاده از VPN یا پراکسی.
* 🛡️ **آزمون مسدودسازی تبلیغات و ردیاب‌ها**: بررسی عملکرد واقعی مسدودکننده تبلیغات، مرورگر، فیلتر DNS، VPN یا روتر در برابر شبکه‌های تبلیغاتی، ابزارهای تحلیل بازدید، ردیاب‌های اجتماعی، پایش خطا، تله‌متری سازندگان دستگاه، اسکریپت‌های ردیابی و پنهان‌سازی عناصر.
* 📋 **چک‌لیست امنیت**: ۲۵۸ مورد امنیت سایبری شخصی در ۱۲ حوزه، با ذخیره پیشرفت در مرورگر.

### 📡 آزمون‌های شبکه

* 🚦 **بررسی دسترسی**: آزمون دسترسی به حداکثر ۶۰ سایت دلخواه با چند دور اندازه‌گیری و نمایش کمترین تأخیر؛ همراه با فهرست‌های آماده برای کشورها، هوش مصنوعی، شبکه‌های اجتماعی، پخش آنلاین، بازی، توسعه‌دهندگان و موارد دیگر. نتیجه نشانه‌ای از امکان دسترسی فعلی شما به اینترنت جهانی ارائه می‌دهد.
* 🚀 **تست سرعت**: اندازه‌گیری دانلود، آپلود و تأخیر در برابر شبکه‌های لبه.
* ⏱️ **تأخیر جهانی**: ارسال Ping به مقصد شما از نقاط آزمون سراسر جهان؛ انتخاب کشورها از نقاط موجود Globalping به تفکیک قاره.
* 🚉 **آزمون MTR**: اجرای MTR از نقاط توزیع‌شده جهانی برای مشاهده مسیر واقعی بسته‌ها.
* 🚧 **بررسی محدودیت دسترسی**: نمایش مناطق دارای نشانه مسدودسازی یک وب‌سایت در جهان و روش‌های احتمالی آن.
* 🚏 **آزمون قواعد پراکسی**: بررسی عملکرد قواعد نرم‌افزار پراکسی مطابق تنظیمات مورد انتظار.

### 🔦 استعلام و زیرساخت

* 📟 **حل‌کننده DNS**: استعلام هم‌زمان یک دامنه از چند حل‌کننده، به تفکیک کشور؛ برای بررسی نشانه‌های دست‌کاری یا آلودگی پاسخ DNS.
* 📓 **استعلام Whois**: دریافت اطلاعات ثبت دامنه، IP و شماره AS.
* 🗄️ **استعلام MAC**: شناسایی سازنده و جزئیات نشانی فیزیکی.
* 🧮 **ماشین‌حساب IP**: محاسبه Subnet، تبدیل قالب نشانی و جزئیات رابط IPv6 برای IP، پیشوند، بازه یا فهرست؛ محاسبات به‌صورت محلی انجام می‌شوند.
* 🧾 **استعلام گروهی IP**: جای‌گذاری فهرست IP یا لاگ خام سرور (Nginx، Apache، دیواره آتش، CDN و غیره) برای دریافت هم‌زمان موقعیت تقریبی IPها.
* 🛰️ **اطلاعات ASN و توپولوژی بالادستی**: نمایش جزئیات AS، تاریخچه اعلان‌های پیشوند IP و مسیرهای بالادستی ASN تا شبکه‌های Tier 1 در کارت IP.
* 🛂 **مشخصات ASN**: نمای جامع هر AS شامل اطلاعات ثبت و رکورد خام Whois، رتبه و اندازه جهانی، ترافیک و کیفیت اتصال، محل استفاده از فضای IPv4، تمام پیشوندهای اعلام‌شده و وضعیت RPKI، شبکه‌های بالادستی، همتا و مشتری، نقاط تبادل اینترنت و دیتاسنترهای محل حضور آن.
* 📶 **وضعیت سرویس‌ها**: دسترسی لحظه‌ای سرویس‌های شناخته‌شده مانند Claude، OpenAI، GitHub و Cloudflare از صفحات رسمی وضعیت، همراه رخدادهای اخیر.

### ✨ امکانات پلتفرم

* 📤 **گزارش قابل اشتراک**: تبدیل نتیجه آزمون‌ها به گزارش تشخیصی در قالب لینک فقط‌خواندنی با انقضای خودکار، Markdown آماده تحلیل هوش مصنوعی یا JSON.
* ⌨️ **رابط Curl**: دریافت IP در ترمینال با یک دستور `curl`.
* 🌍 **زمین آنلاین**: پنلی برای نمایش رخدادهای اختلال اینترنت جهانی هم‌زمان با وقوع آن‌ها.
* 🌗 **حالت تیره**: هماهنگی خودکار با تنظیم سیستم و امکان تغییر دستی.
* 📲 **PWA**: قابل نصب مانند برنامه روی گوشی و به صورت برنامه Chrome در دسکتاپ.
* ⚡ **میان‌برهای صفحه‌کلید**: ابزارها میان‌بر دارند؛ برای دیدن فهرست، کلید `?` را بزنید.
* 🔤 **چندزبانه**: رابط رسمی در ۶ زبان عرضه می‌شود؛ افزودن زبان از طریق بسته زبان انجام می‌شود.

## 📕 راه‌اندازی

### استفاده از Docker

با یک دستور اجرا کنید:

```bash
docker run -d -p 18966:18966 --name myip --restart always jason5ng32/myip:latest
```

یا از دکمه «Deploy with Docker» بالای صفحه استفاده کنید.

### نصب در محیط Node

پس از نصب Node.js، سورس را دریافت کنید:

```bash
git clone https://github.com/jason5ng32/MyIP.git
cd MyIP
```

وابستگی‌ها را نصب و برنامه را Build کنید. این پروژه از pnpm استفاده می‌کند؛ اگر نصب نشده است، ابتدا آن را نصب کنید (npm همراه Node عرضه می‌شود):

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

اجرا:

```bash
pnpm start
```

برنامه روی پورت ۱۸۹۶۶ اجرا می‌شود.

## ⚙️ پیکربندی

> [!IMPORTANT]
> **اعتبارنامه MaxMind GeoLite2 لازم است.** استعلام موقعیت IP و ASN به آن وابسته است؛ بدون آن منبع MaxMind خطای 503 می‌دهد. دریافت اعتبارنامه رایگان است: → [راه‌اندازی MaxMind](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **برای دامنه واقعی، تنظیم `ALLOWED_DOMAINS` ضروری است.** این فهرست میزبان‌های مجاز API بک‌اند است؛ بدون آن درخواست از دامنه‌ای غیر از localhost با خطای 403 روبه‌رو می‌شود. → [Reverse Proxy و دامنه‌ها](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e DATASET_AUTO_UPDATE="true" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

سایر تنظیمات، از کلیدهای API اختیاری و امنیت گرفته تا لاگ، Sentry و دامنه‌های رابط curl در [مرجع متغیرهای محیطی](https://docs.ipcheck.ing/developer/reference/environment-variables) توضیح داده شده‌اند.

## 📖 مستندات

راهنماهای کامل در مرکز مستندات MyIP منتشر شده‌اند: **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [راهنمای توسعه‌دهنده](https://docs.ipcheck.ing/developer) — نصب، پیکربندی، معماری و مشارکت.
* [دانشنامه](https://docs.ipcheck.ing/knowledge-base) — روش کار با هر ابزار، عیب‌یابی گام‌به‌گام شبکه و مفاهیم شبکه.

## 🤝 مشارکت

از مشارکت شما استقبال می‌کنیم! مجموعه‌ای از وظایف مناسب تازه‌کاران آماده شده است که مسیر دقیق فایل‌ها، معیار پذیرش و تست‌های لازم را مشخص می‌کنند:

* 🏷️ [مسائل مناسب اولین مشارکت](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue) — افزودن حل‌کننده DNS کشور خود، فهرست‌های آماده سایت‌ها، ترجمه README، بهبود ترجمه و موارد دیگر.
* 🌐 [TRANSLATING.md](TRANSLATING.md) — افزودن زبان در صورت پذیرش طبق سیاست پروژه: بسته زبان و یک ورودی رجیستری. **ترجمه ناقص برای اولین PR زبان‌های مورد پذیرش نیز خوشایند است.**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md) — راه‌اندازی، قواعد توسعه و روند PRها (شاخه مقصد `dev`).

## 👩🏻‍💻 استفاده پیشرفته

<details>
<summary>قواعد پراکسی برای بررسی هم‌زمان IP اصلی و IP پراکسی</summary>

اگر برای اتصال اینترنت از پراکسی استفاده می‌کنید، می‌توانید قاعده زیر را متناسب با کلاینت خود تنظیم کنید. این پیکربندی امکان مشاهده IP اصلی و IP هنگام استفاده از پراکسی را فراهم می‌کند:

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

## 💖 حامیان مالی و پشتیبانان

MyIP رایگان و متن‌باز است، اما برای اجرا به سرورها، داده‌ها و سرویس‌های واقعی وابسته است. شرکت‌های زیر به ادامه این پروژه کمک می‌کنند و محصولات مفیدی ارائه می‌دهند.

**حامیان مالی**

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>** — بک‌اند بدون سرور با قابلیت شاخه‌سازی برای اپلیکیشن‌ها و ایجنت‌ها، ساخته‌شده بر پایه Lakebase Postgres، همراه با Auth، Object Storage، Realtime، Functions و AI Gateway.

<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4"><img src="https://res.ipcheck.ing/img/proxyseller_sps.png" alt="Proxy-Seller" height="50" /></a><br />
↳ **<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4">Proxy-Seller</a>** — ارائه‌دهنده پراکسی‌های خصوصی خانگی، موبایل (4G/5G/LTE)، ISP و دیتاسنتر IPv4/IPv6 با پشتیبانی HTTP(S) و SOCKS5؛ بیش از ۴۷ میلیون IP خانگی در بیش از ۲۲۰ موقعیت، انتخاب دقیق کشور، شهر و ISP، دسترس‌پذیری ۹۹٫۷٪ و پشتیبانی شبانه‌روزی. کاربران MyIP می‌توانند با کد `CHECKINGIP15` از ۱۵٪ تخفیف استفاده کنند.

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>** — سرور مجازی KVM با عملکرد بالا، موقعیت‌های جهانی، اتصال سریع و IPv4 و IPv6.

----

**پشتیبانان**

پشتیبانان، سرویس رایگان یا اعتبار استفاده از ابزارها و زیرساخت مورد نیاز MyIP را فراهم می‌کنند. از حمایت شما از متن‌باز سپاسگزاریم.

| پشتیبان | خدمات |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>شبکه جهانی CDN، امنیت، DNS و برنامه‌های بدون سرور.</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>سازمان غیرانتفاعی دانشگاه ایالتی اورگن برای پیشرفت فناوری‌های متن‌باز.</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>پایش برنامه، ردیابی خطا و مسیر اجرا و بازپخش نشست.</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>API و پایگاه داده اطلاعات IP برای موقعیت‌یابی، ASN، تشخیص VPN و سوءاستفاده.</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>API موقعیت IP همراه با تشخیص پراکسی، VPN و میزبانی و استعلام WHOIS دامنه.</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>بازبینی کد با هوش مصنوعی با درک کل پایگاه کد.</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>بازبینی کد با هوش مصنوعی برای یافتن باگ پیش از انتشار.</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>پلتفرم مستندسازی برای تیم‌های فنی.</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>مدیریت گذرواژه و اسرار برای افراد و تیم‌ها.</sub> |

مایل به حمایت مالی از MyIP هستید؟ [حامی مالی شوید](https://github.com/sponsors/jason5ng32)

## 📄 مجوز

[AGPL-3.0](LICENSE) © Jason Ng
