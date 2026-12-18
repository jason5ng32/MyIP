# 🧰 MyIP - আরও ভালো একটা IP টুলবক্স

> [!NOTE]
> এটা কমিউনিটির রাখা একটা অনুবাদ। মূল সোর্স ইংরেজি README, তাই এই ভার্সনটা মাঝে মাঝে পিছিয়ে থাকতে পারে।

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

একটা ওপেন-সোর্স, অল-ইন-ওয়ান IP টুলবক্স: একাধিক সোর্স থেকে IP দেখা, কানেক্টিভিটি টেস্ট, WebRTC আর DNS লিক ধরা, স্পিড টেস্ট, MTR, সেন্সরশিপ চেক, Whois সহ আরও অনেক কিছু। মাত্র একটা Docker কমান্ডেই নিজের সার্ভারে চালাতে পারবেন।

👉 ডেমো: [https://ipcheck.ing](https://ipcheck.ing)

চাইলে ডেমোটা বুকমার্ক করে রাখুন, অথবা নিজেই ডিপ্লয় করে নিন।

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 ফিচারসমূহ

### 🪪 আপনার IP আর পরিচয়

* 🛜 **IP কার্ড**: একাধিক আলাদা সোর্স থেকে পাশাপাশি আপনার IPv4 আর IPv6 বের করে: দেশ, অঞ্চল, শহর, ASN, প্রতিষ্ঠান আর ওই IP-র লোকাল টাইম জোন।
* 🔍 **IP খুঁজুন**: যেকোনো IP অ্যাড্রেস নিয়ে কৌতূহল থাকলে, সেটারও একই রকম বিস্তারিত তথ্য দেখায়।
* 📸 **স্ন্যাপশট হিস্টরি**: হোমপেজ যতবার খোলেন, ততবার টেস্টগুলোর ফলাফল (IP তথ্য, কানেক্টিভিটি, WebRTC, DNS লিক টেস্ট, স্পিড টেস্ট) একটা স্ন্যাপশট হিসেবে সেভ হয়। যেকোনো দুটো মিলিয়ে দেখুন, কোডের diff-এর মতো লাইন ধরে ধরে পার্থক্য পড়ুন; দরকারিগুলোর নাম দিন বা পিন করে রাখুন। সবকিছু শুধু আপনার ব্রাউজারেই থাকে।
* 🖥️ **ব্রাউজার ফিঙ্গারপ্রিন্ট**: কয়েকভাবে আপনার ব্রাউজার ফিঙ্গারপ্রিন্ট হিসাব করে, আর দেখায় কোন জিনিসগুলো দিয়ে আপনাকে চেনা যায়।

### 🕵️ লিক আর প্রাইভেসি

* 🚥 **WebRTC ডিটেকশন**: WebRTC কানেকশনের সময় কোন IP অ্যাড্রেস ফাঁস হচ্ছে তা দেখায়, আপনার ব্রাউজারের প্রাইভেসি সুরক্ষা চালু আছে কি না সেটাও।
* 🛑 **DNS লিক টেস্ট**: আপনার কোয়েরি কোন কোন DNS এন্ডপয়েন্ট রিজলভ করছে তা দেখায়, যাতে VPN বা প্রক্সি ব্যবহারের সময় DNS লিকের ঝুঁকি বুঝতে পারেন।
* 🛡️ **অ্যাড ও ট্র্যাকার ব্লকিং টেস্ট**: আপনার অ্যাড ব্লকার, ব্রাউজার, DNS ফিল্টার, VPN বা রাউটার আসলে কী কী আটকাচ্ছে তা চেক করে: অ্যাড নেটওয়ার্ক, অ্যানালিটিক্স, সোশ্যাল ট্র্যাকার, এরর মনিটরিং, ডিভাইস কোম্পানির টেলিমেট্রি, ট্র্যাকিং স্ক্রিপ্ট আর এলিমেন্ট লুকানো।
* 📋 **সিকিউরিটি চেকলিস্ট**: ১২টা বিষয়ে ২৫৮টা পয়েন্টের একটা ব্যক্তিগত সাইবার সিকিউরিটি চেকলিস্ট, আপনার অগ্রগতি ব্রাউজারেই সেভ থাকে।

### 📡 নেটওয়ার্ক টেস্ট

* 🚦 **কানেক্টিভিটি চেক**: আপনার পছন্দের সর্বোচ্চ ৬০টা সাইটে ঢোকা যাচ্ছে কি না টেস্ট করে, কয়েক রাউন্ড চালিয়ে সবচেয়ে কম ল্যাটেন্সিটা দেখায়। সাথে আছে বাছাই করা লিস্ট ইমপোর্টের সুবিধা: দেশভিত্তিক প্যাক থেকে শুরু করে AI, সোশ্যাল, স্ট্রিমিং, গেমিং, ডেভেলপারসহ আরও অনেক কিছু। ফলাফল দেখে জানিয়ে দেয়, এই মুহূর্তে আপনার পক্ষে পুরো দুনিয়ার ইন্টারনেটে ঢোকা সম্ভব কি না।
* 🚀 **স্পিড টেস্ট**: এজ নেটওয়ার্কের সাথে আপনার ডাউনলোড, আপলোড আর ল্যাটেন্সি মাপে।
* ⏱️ **গ্লোবাল ল্যাটেন্সি টেস্ট**: সারা দুনিয়ার প্রোব থেকে আপনার টার্গেটে পিং করে। Globalping-এর সব প্রোব থেকে মহাদেশ ধরে সাজানো দেশগুলো বেছে নিতে পারবেন।
* 🚉 **MTR টেস্ট**: দুনিয়ার নানা জায়গার প্রোব থেকে MTR চালিয়ে দেখায়, প্যাকেটগুলো আসলে কোন পথে যাচ্ছে।
* 🚧 **সেন্সরশিপ চেক**: কোনো ওয়েবসাইট দুনিয়ার কোথায় কোথায় ব্লক করা আছে, আর কোন উপায়ে, তা দেখায়।
* 🚏 **প্রক্সি রুল টেস্ট**: আপনার প্রক্সি সফটওয়্যারের রুলগুলো যেভাবে সেট করেছেন, সেভাবেই কাজ করছে কি না যাচাই করে।

### 🔦 লুকআপ আর ইনফ্রাস্ট্রাকচার

* 📟 **DNS রিজলভার**: একসাথে কয়েকটা রিজলভার দিয়ে একটা ডোমেইন রিজলভ করে, দেশ অনুযায়ী সাজিয়ে দেখায়। হাইজ্যাক বা কন্টামিনেশন ধরার সহজ উপায়।
* 📓 **Whois সার্চ**: ডোমেইন নেম, IP অ্যাড্রেস আর AS নম্বরের Whois খোঁজে।
* 🗄️ **MAC লুকআপ**: কোনো ফিজিক্যাল অ্যাড্রেসের পেছনে কোন ভেন্ডর আর কী তথ্য আছে, তা বের করে।
* 🧮 **IP ক্যালকুলেটর**: যেকোনো IP, প্রিফিক্স, রেঞ্জ বা লিস্টের সাবনেট হিসাব, নোটেশন বদল আর IPv6 ইন্টারফেসের বিস্তারিত, সবকিছু আপনার ডিভাইসেই হিসাব হয়।
* 🧾 **একসাথে অনেক IP লুকআপ**: IP-র লিস্ট বা সার্ভারের লগ (Nginx, Apache, ফায়ারওয়াল, CDN…) সরাসরি পেস্ট করুন, সব IP-র লোকেশন একবারে বের হয়ে যাবে।
* 🛰️ **ASN তথ্য আর আপস্ট্রিম টপোলজি**: প্রতিটা IP কার্ডেই আছে: AS-এর বিস্তারিত, ওই IP-র প্রিফিক্সের পুরোনো ঘোষণাগুলো, আর ওই ASN থেকে Tier 1 ব্যাকবোন পর্যন্ত আপস্ট্রিম পথগুলো।
* 🛂 **ASN প্রোফাইল**: যেকোনো AS-এর পুরো চিত্র: Whois-এর আসল রেকর্ডসহ রেজিস্ট্রেশন, গ্লোবাল র‍্যাংক আর আকার, ট্রাফিক আর কানেকশনের মান, এর IPv4 অ্যাড্রেস কোথায় ব্যবহার হচ্ছে, RPKI স্ট্যাটাসসহ ঘোষণা করা প্রতিটা প্রিফিক্স, এর আপস্ট্রিম, পিয়ার আর কাস্টমার, আর কোন কোন ইন্টারনেট এক্সচেঞ্জ ও ডেটা সেন্টারে এটা আছে।
* 📶 **সার্ভিস স্ট্যাটাস**: Claude, OpenAI, GitHub, Cloudflare সহ পরিচিত সার্ভিসগুলো এখন চালু আছে কি না, তাদের অফিশিয়াল স্ট্যাটাস পেজ থেকে, সাম্প্রতিক সমস্যাগুলোসহ।

### ✨ প্ল্যাটফর্ম

* 📤 **শেয়ার করার মতো রিপোর্ট**: আপনার টেস্টের ফলাফল দিয়ে একটা ডায়াগনস্টিক রিপোর্ট বানান: নির্দিষ্ট সময় পর আপনা থেকেই মেয়াদ শেষ হয় এমন শুধু-দেখার লিংক, AI-তে দেওয়ার মতো Markdown, অথবা JSON।
* ⌨️ **Curl API**: টার্মিনাল থেকে একটা মাত্র `curl` কমান্ডেই নিজের IP জেনে নিন।
* 🌍 **Earth Online**: দুনিয়াজুড়ে ইন্টারনেট বিভ্রাটের খবর ঘটার সাথে সাথে দেখায় এমন একটা প্যানেল।
* 🌗 **ডার্ক মোড**: আপনার সিস্টেমের সেটিং অনুযায়ী নিজে থেকেই বদলায়, চাইলে হাতেও বদলাতে পারবেন।
* 📲 **PWA**: ফোনে অ্যাপ হিসেবে, আর ডেস্কটপে Chrome অ্যাপ হিসেবে ইনস্টল করা যায়।
* ⚡ **কীবোর্ড শর্টকাট**: প্রতিটা ফাংশনের জন্য একটা করে শর্টকাট আছে, লিস্ট দেখতে `?` চাপুন।
* 🔤 **একাধিক ভাষা**: UI এখন ৬টা ভাষায় আছে, আর আপনার ভাষা যোগ করতে লাগবে শুধু একটা লোকেল প্যাক।

## 📕 কীভাবে ব্যবহার করবেন

### Docker দিয়ে

একটা কমান্ডেই চালু:

```bash
docker run -d -p 18966:18966 --name myip --restart always jason5ng32/myip:latest
```

অথবা এই পেজের একদম ওপরে "Deploy with Docker" বাটনে ক্লিক করুন।

### Node এনভায়রনমেন্টে ডিপ্লয় করা

আগে দেখে নিন Node.js ইনস্টল করা আছে কি না, তারপর কোড ক্লোন করুন:

```bash
git clone https://github.com/jason5ng32/MyIP.git
cd MyIP
```

ইনস্টল আর বিল্ড করুন। এই প্রজেক্টে pnpm ব্যবহার হয়, না থাকলে আগে সেটা ইনস্টল করে নিন (npm তো Node-এর সাথেই আসে, তাই এই কমান্ড সবসময় কাজ করবে):

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

চালান:

```bash
pnpm start
```

প্রোগ্রামটা 18966 পোর্টে চলবে।

## ⚙️ কনফিগারেশন

> [!IMPORTANT]
> **MaxMind GeoLite2-এর ক্রেডেনশিয়াল লাগবেই।** IP-র লোকেশন আর ASN লুকআপ এগুলো দিয়েই চলে; এগুলো ছাড়া MaxMind সোর্স 503 দেয়। এগুলো ফ্রি: → [MaxMind Setup](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **আসল ডোমেইনে চালালে `ALLOWED_DOMAINS` দিতেই হবে।** এটা ব্যাকএন্ড API-র জন্য অনুমোদিত হোস্টনেমের লিস্ট; এটা ছাড়া localhost ছাড়া অন্য যেকোনো ডোমেইন থেকে আসা প্রতিটা রিকোয়েস্ট 403 পাবে। → [Reverse Proxy & Domains](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e DATASET_AUTO_UPDATE="true" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

বাকি সবকিছু (ঐচ্ছিক API কী, সিকিউরিটি, লগিং, Sentry, curl API-র ডোমেইন) [Environment Variables reference](https://docs.ipcheck.ing/developer/reference/environment-variables)-এ লেখা আছে।

## 📖 ডকুমেন্টেশন

পুরো গাইডগুলো আছে MyIP ডকস সেন্টারে: **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [Developer Guide](https://docs.ipcheck.ing/developer): ডিপ্লয়মেন্ট, কনফিগারেশন, আর্কিটেকচার আর কীভাবে অবদান রাখবেন
* [Knowledge Base](https://docs.ipcheck.ing/knowledge-base): প্রতিটা টুল কীভাবে ব্যবহার করবেন, ধাপে ধাপে নেটওয়ার্ক সমস্যা খোঁজা, আর নেটওয়ার্কিংয়ের মূল ধারণাগুলো

## 🤝 অবদান রাখুন

যেকোনো অবদান সাদরে গ্রহণযোগ্য! নতুনদের জন্য সহজ কিছু কাজ আমরা বাছাই করে রাখি। প্রতিটাতে ঠিক কোন ফাইলে কাজ, কী হলে কাজ শেষ, আর এমন টেস্ট দেওয়া থাকে যা আপনাকে সফল বিল্ড পর্যন্ত পৌঁছে দেয়:

* 🏷️ [Good first issues](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue): আপনার দেশের একটা DNS রিজলভার যোগ করা, বাছাই করা সাইটের লিস্ট যোগ করা, README আপনার ভাষায় অনুবাদ করা, অনুবাদ ঘষামাজা করাসহ আরও অনেক কিছু
* 🌐 [TRANSLATING.md](TRANSLATING.md): UI আপনার ভাষায় আনুন: একটা লোকেল প্যাক আর রেজিস্ট্রিতে এক লাইন, আর **আংশিক অনুবাদও প্রথম PR হিসেবে স্বাগত**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md): সেটআপ, নিয়মকানুন আর PR কীভাবে এগোয় (`dev` ব্রাঞ্চে PR দিন)

## 👩🏻‍💻 অ্যাডভান্সড ব্যবহার

<details>
<summary>একসাথে আপনার আসল IP আর প্রক্সি IP চেক করার জন্য প্রক্সি রুল</summary>

ইন্টারনেট চালাতে প্রক্সি ব্যবহার করলে, আপনার প্রক্সি কনফিগারেশনে এই রুলটা যোগ করে নিতে পারেন (নিজের ক্লায়েন্ট অনুযায়ী বদলে নিন)। এতে আপনার আসল IP আর প্রক্সি চালু থাকা অবস্থার IP, দুটোই চেক করতে পারবেন:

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

## 💖 স্পনসর ও সাপোর্টার

MyIP ফ্রি আর ওপেন সোর্স, কিন্তু এটা চলে আসল সার্ভার, ডেটা সোর্স আর সার্ভিসের ওপর। এই কোম্পানিগুলো এটাকে এভাবেই রাখতে সাহায্য করে, আর এদের সবার প্রোডাক্টই ভালো।

**স্পনসর**

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>**: Neon হলো অ্যাপ আর এজেন্টের জন্য একটা সার্ভারলেস, ব্রাঞ্চ করা যায় এমন ব্যাকএন্ড, যা Lakebase Postgres-এর ওপর তৈরি, সাথে আছে Auth, Object Storage, Realtime, Functions আর একটা AI Gateway।

<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4"><img src="https://res.ipcheck.ing/img/proxyseller_sps.png" alt="Proxy-Seller" height="50" /></a><br />
↳ **<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4">Proxy-Seller</a>**: HTTP(S) আর SOCKS5 সাপোর্টসহ প্রাইভেট রেসিডেনশিয়াল, মোবাইল (4G/5G/LTE), ISP আর ডেটাসেন্টার IPv4/IPv6 প্রক্সি দেয়; ২২০টার বেশি লোকেশনে ৪ কোটি ৭০ লাখের বেশি রেসিডেনশিয়াল IP, দেশ/শহর/ISP ধরে নিখুঁত টার্গেটিং, ৯৯.৭% আপটাইম আর ২৪/৭ সাপোর্ট। MyIP ব্যবহারকারীরা প্রোমো কোড `CHECKINGIP15` দিয়ে ১৫% ছাড় পাবেন।

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>**: দুনিয়ার নানা লোকেশনে দ্রুত কানেক্টিভিটির হাই-পারফরম্যান্স KVM VPS, IPv4 আর IPv6 দুটোই সাথে।

----

**সাপোর্টার**

সাপোর্টাররা MyIP-কে প্রজেক্টের দরকারি টুল আর ইনফ্রাস্ট্রাকচারের জন্য ফ্রি সার্ভিস বা ক্রেডিট দেয়। ওপেন সোর্সের পাশে থাকার জন্য ধন্যবাদ।

| সাপোর্টার | তারা কী করে |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>CDN, সিকিউরিটি, DNS আর সার্ভারলেস অ্যাপের জন্য গ্লোবাল নেটওয়ার্ক।</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>Oregon State University-র একটা অলাভজনক প্রতিষ্ঠান, যারা ওপেন সোর্স প্রযুক্তি এগিয়ে নিতে কাজ করে।</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>এরর ট্র্যাকিং, ট্রেসিং আর সেশন রিপ্লেসহ অ্যাপ্লিকেশন মনিটরিং।</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>লোকেশন, ASN, VPN আর অপব্যবহার ধরার জন্য IP ইন্টেলিজেন্স API আর ডেটাবেস।</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>প্রক্সি, VPN আর হোস্টিং ধরার সুবিধাসহ IP লোকেশন API, সাথে ডোমেইনের WHOIS লুকআপ।</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>আপনার পুরো কোডবেস বোঝে এমন AI কোড রিভিউ।</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>রিলিজের আগেই বাগ ধরে ফেলে এমন AI কোড রিভিউ।</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>টেকনিক্যাল টিমের জন্য ডকুমেন্টেশন প্ল্যাটফর্ম।</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>ব্যক্তি আর টিমের জন্য পাসওয়ার্ড ম্যানেজার ও সিক্রেট ম্যানেজমেন্ট।</sub> |

MyIP স্পনসর করতে চান? [স্পনসর হোন](https://github.com/sponsors/jason5ng32)

## 📄 লাইসেন্স

[AGPL-3.0](LICENSE) © Jason Ng
