# 🧰 MyIP - A Better IP Toolbox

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

An open-source, all-in-one IP toolbox: IP lookup from multiple sources, connectivity tests, WebRTC & DNS-leak detection, speed test, MTR, censorship checks, Whois, and more — self-hostable with one Docker command.

👉 Demo: [https://ipcheck.ing](https://ipcheck.ing)

Feel free to bookmark the demo or deploy your own.

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 Features

### 🪪 Your IP & Identity

* 🛜 **IP Cards**: Detects your IPv4 and IPv6 from multiple independent sources side by side — country, region, city, ASN, organization, and the IP's local time zone.
* 🔍 **Query IP**: Looks up the same detailed information for any IP address you're curious about.
* 📸 **Snapshot History**: Saves the results of the homepage tests — IP information, connectivity, WebRTC, DNS leak test, speed test — as a snapshot whenever they change, or on every visit if you prefer. Compare any two and read the differences line by line, like a code diff; name or pin the ones that matter — stored in your browser only.
* 🖥️ **Browser Fingerprint**: Calculates your browser fingerprint in multiple ways and shows what makes you identifiable.

### 🕵️ Leaks & Privacy

* 🚥 **WebRTC Detection**: Reveals the IP address exposed during WebRTC connections — including whether your browser's privacy hardening is on.
* 🛑 **DNS Leak Test**: Shows which DNS endpoints resolve your queries, to evaluate the risk of DNS leaks when using VPNs or proxies.
* 🛡️ **Ad & Tracker Blocking Test**: Checks what your ad blocker, browser, DNS filter, VPN or router actually blocks — ad networks, analytics, social trackers, error monitoring, device-maker telemetry, tracking scripts and element hiding.
* 📋 **Security Checklist**: A 258-item personal cybersecurity checklist across 12 areas, with progress saved in your browser.

### 📡 Network Tests

* 🚦 **Connectivity Check**: Tests the reachability of up to 60 sites of your choice, with multi-round minimum-latency results — plus curated import lists, from country packs to AI, social, streaming, gaming, developer, and more. Based on the results, it signals whether global internet access is currently feasible for you.
* 🚀 **Speed Test**: Measures your download, upload, and latency against edge networks.
* ⏱️ **Global Latency Test**: Pings your target from probes all over the world — pick countries from all available Globalping probes, grouped by continent.
* 🚉 **MTR Test**: Runs MTR from globally distributed probes to see the route packets actually take.
* 🚧 **Censorship Check**: Shows where a website is blocked worldwide — and by what means.
* 🚏 **Proxy Rule Test**: Verifies that your proxy software's rule configuration works the way you intended.

### 🔦 Lookup & Infrastructure

* 📟 **DNS Resolver**: Resolves a domain through multiple resolvers at once, grouped by country — an easy way to spot hijacking or contamination.
* 📓 **Whois Search**: Performs Whois lookups for domain names, IP addresses, and AS numbers.
* 🗄️ **MAC Lookup**: Identifies the vendor and details behind a physical address.
* 🧮 **IP Calculator**: Subnet math, notation conversions and IPv6 interface details for any IP, prefix, range or list, computed locally.
* 🧾 **Bulk IP Lookup**: Paste IP lists or raw server logs (Nginx, Apache, firewall, CDN…) to geolocate all their IPs at once.
* 🛰️ **ASN Info & Upstream Topology**: Right on each IP card — AS details, historical announcements for the IP's prefix, and the upstream paths from its ASN to the Tier 1 backbone.
* 🛂 **ASN Profile**: The full picture of any AS — registration with the raw Whois record, global rank and size, traffic and connection quality, where its IPv4 space is used, every announced prefix with its RPKI status, its upstreams, peers and customers, and the internet exchanges and data centers where it is present.
* 📶 **Service Status**: Live availability of well-known services — Claude, OpenAI, GitHub, Cloudflare, and more — from their official status pages, with recent incidents.

### ✨ Platform

* 📤 **Shareable Reports**: Turn your test results into a diagnostic report — a read-only link with auto-expiry, AI-ready Markdown, or JSON.
* ⌨️ **Curl API**: Get your IP from the terminal with a single `curl` command.
* 🌍 **Earth Online**: A panel broadcasting global internet outage events as they happen.
* 🌗 **Dark Mode**: Follows your system automatically, with a manual toggle.
* 📲 **PWA**: Installable as an app on your phone and as a Chrome app on your desktop.
* ⚡ **Keyboard Shortcuts**: Every function has one — press `?` to see the list.
* 🔤 **Multiple Languages**: The UI ships in 6 languages, and adding yours takes one locale pack.

### 🎈 Just for Fun

* 🧬 **Cyber Archetype Atlas**: An MBTI-style reading of your connection and browser — four traits, a four-letter code, and one of 16 illustrated archetypes.

## 📕 Deployment & Configuration

### Deploying with Docker

One command and you're up:

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

The program will run on port 18966. Prefer Docker Compose? → [Deploy with Docker](https://docs.ipcheck.ing/developer/getting-started/deploy-with-docker)

### Deploying with Node.js and pnpm

Make sure you have Node.js 26 or later installed, then clone the code:

```bash
git clone --filter=blob:none https://github.com/jason5ng32/MyIP.git
cd MyIP
```

Create your configuration file, then fill in the settings described [below](#configuration):

```bash
cp .env.example .env
```

Install and build. This project uses pnpm — if you don't have it, install it first (npm ships with Node, so this command always works):

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

Run:

```bash
pnpm start
```

The program will run on port 18966. To keep it running with pm2, see [Deploy with Node.js](https://docs.ipcheck.ing/developer/getting-started/deploy-with-nodejs).

### Configuration

Both ways of deploying need the same two settings:

> [!IMPORTANT]
> **MaxMind GeoLite2 credentials are required.** They power IP geolocation and ASN lookups — without them, the MaxMind source returns 503. They're free: → [MaxMind Setup](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **`ALLOWED_DOMAINS` is required unless you only use `localhost`.** Set it to the domain or IP address you open MyIP at, without `https://` or a port; separate several with commas. Without it, every API request from any other address gets 403. → [Reverse Proxy & Domains](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

Everything else — optional API keys, security, logging, Sentry, the curl API domains — is documented in the [Environment Variables reference](https://docs.ipcheck.ing/developer/reference/environment-variables).

## 📖 Documentation

Full guides live in the MyIP Docs Center: **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [Developer Guide](https://docs.ipcheck.ing/developer) — deployment, configuration, architecture, and contributing
* [Knowledge Base](https://docs.ipcheck.ing/knowledge-base) — how to use every tool, step-by-step network diagnosis, and networking concepts

## 💖 Sponsors & Supporters

MyIP is free and open source, but it runs on real servers, data sources and services. These companies help keep it that way, and they all make good products.

**Sponsors**

<a href="https://proxylane.dev/go/myip-gh"><img src="https://res.ipcheck.ing/img/proxylane_logo.png" alt="ProxyLane" height="50" /></a><br />
↳ **<a href="https://proxylane.dev/go/myip-gh">ProxyLane</a>** — Residential, mobile and static ISP proxies. 98.7% of IPs rated low risk by Scamalytics. Code MYIP30: 30% off.

&nbsp;

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>** — Neon is a serverless, branchable backend for apps and agents, built on Lakebase Postgres with Auth, Object Storage, Realtime, Functions, and an AI Gateway.

&nbsp;

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>** — High-performance KVM VPS with global locations, fast connectivity, and IPv4 & IPv6 included.

----

**Supporters**

Supporters provide MyIP with free services or credits for the tools and infrastructure the project relies on. Thank you for backing open source.

| Supporter | What they do |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>Global network for CDN, security, DNS and serverless apps.</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>A nonprofit organization at Oregon State University working for the advancement of open source technologies.</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>Application monitoring with error tracking, tracing and session replay.</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>IP intelligence API and databases for geolocation, ASN, VPN and abuse detection.</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>IP geolocation API with proxy, VPN and hosting detection, plus domain WHOIS lookup.</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>AI code review that understands your whole codebase.</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>AI code review that catches bugs before they ship.</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>Documentation platform for technical teams.</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>Password manager and secrets management for people and teams.</sub> |

Interested in sponsoring MyIP? [Become a sponsor](https://github.com/sponsors/jason5ng32)

## 🤝 Contributing

Contributions are welcome! We keep a curated set of beginner-friendly tasks — each with exact file paths, acceptance criteria, and tests that guide you to a green build:

* 🏷️ [Good first issues](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue) — add a DNS resolver from your country, add curated site lists, translate the README into your language, polish translations, and more
* 🌐 [TRANSLATING.md](TRANSLATING.md) — improve an existing UI translation, or add Spanish, German or Japanese: a new language is merged once it is **complete and reviewed by a native speaker**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md) — setup, conventions, and how PRs flow (target the `dev` branch)

Thanks to everyone who has contributed to MyIP:

<!-- contributors:start (generated by `pnpm readme-contributors`) -->
<p>
<a href="https://github.com/jason5ng32"><img src="https://avatars.githubusercontent.com/u/1546290?s=96" width="48" height="48" alt="jason5ng32" /></a>
<a href="https://github.com/dofy"><img src="https://avatars.githubusercontent.com/u/344197?s=96" width="48" height="48" alt="dofy" /></a>
<a href="https://github.com/Jeamorg"><img src="https://avatars.githubusercontent.com/u/93057377?s=96" width="48" height="48" alt="Jeamorg" /></a>
<a href="https://github.com/hduhdc"><img src="https://avatars.githubusercontent.com/u/25171805?s=96" width="48" height="48" alt="hduhdc" /></a>
<a href="https://github.com/wangyanan19"><img src="https://avatars.githubusercontent.com/u/132602213?s=96" width="48" height="48" alt="wangyanan19" /></a>
<a href="https://github.com/Setilis"><img src="https://avatars.githubusercontent.com/u/7720724?s=96" width="48" height="48" alt="Setilis" /></a>
<a href="https://github.com/declandragon"><img src="https://avatars.githubusercontent.com/u/37643710?s=96" width="48" height="48" alt="declandragon" /></a>
<a href="https://github.com/aligunesv"><img src="https://avatars.githubusercontent.com/u/82121296?s=96" width="48" height="48" alt="aligunesv" /></a>
<a href="https://github.com/Jasonhiddle512"><img src="https://avatars.githubusercontent.com/u/214241530?s=96" width="48" height="48" alt="Jasonhiddle512" /></a>
<a href="https://github.com/tasodoufu"><img src="https://avatars.githubusercontent.com/u/313684430?s=96" width="48" height="48" alt="tasodoufu" /></a>
<a href="https://github.com/vitorparras"><img src="https://avatars.githubusercontent.com/u/43687831?s=96" width="48" height="48" alt="vitorparras" /></a>
<a href="https://github.com/MFA-G"><img src="https://avatars.githubusercontent.com/u/136257088?s=96" width="48" height="48" alt="MFA-G" /></a>
<a href="https://github.com/VedantMadane"><img src="https://avatars.githubusercontent.com/u/6527493?s=96" width="48" height="48" alt="VedantMadane" /></a>
<a href="https://github.com/taljeon"><img src="https://avatars.githubusercontent.com/u/169621860?s=96" width="48" height="48" alt="taljeon" /></a>
<a href="https://github.com/fly1d"><img src="https://avatars.githubusercontent.com/u/309400591?s=96" width="48" height="48" alt="fly1d" /></a>
<a href="https://github.com/akidsfree"><img src="https://avatars.githubusercontent.com/u/8955005?s=96" width="48" height="48" alt="akidsfree" /></a>
<a href="https://github.com/vsolano9"><img src="https://avatars.githubusercontent.com/u/70475442?s=96" width="48" height="48" alt="vsolano9" /></a>
<a href="https://github.com/iamprashanthchowdary"><img src="https://avatars.githubusercontent.com/u/278333694?s=96" width="48" height="48" alt="iamprashanthchowdary" /></a>
<a href="https://github.com/9anna-na"><img src="https://avatars.githubusercontent.com/u/314169712?s=96" width="48" height="48" alt="9anna-na" /></a>
<a href="https://github.com/WilliamK112"><img src="https://avatars.githubusercontent.com/u/164879897?s=96" width="48" height="48" alt="WilliamK112" /></a>
<a href="https://github.com/sage-s11"><img src="https://avatars.githubusercontent.com/u/181658133?s=96" width="48" height="48" alt="sage-s11" /></a>
<a href="https://github.com/Mora140"><img src="https://avatars.githubusercontent.com/u/63200766?s=96" width="48" height="48" alt="Mora140" /></a>
<a href="https://github.com/Antisocialworld"><img src="https://avatars.githubusercontent.com/u/287058904?s=96" width="48" height="48" alt="Antisocialworld" /></a>
<a href="https://github.com/avirajkmar848-png"><img src="https://avatars.githubusercontent.com/u/292680783?s=96" width="48" height="48" alt="avirajkmar848-png" /></a>
<a href="https://github.com/HonghuangKongJian"><img src="https://avatars.githubusercontent.com/u/90440459?s=96" width="48" height="48" alt="HonghuangKongJian" /></a>
<a href="https://github.com/ylfeid"><img src="https://avatars.githubusercontent.com/u/261695633?s=96" width="48" height="48" alt="ylfeid" /></a>
<a href="https://github.com/AnushreeKasturi"><img src="https://avatars.githubusercontent.com/u/219416439?s=96" width="48" height="48" alt="AnushreeKasturi" /></a>
<a href="https://github.com/rqms40"><img src="https://avatars.githubusercontent.com/u/155267500?s=96" width="48" height="48" alt="rqms40" /></a>
<a href="https://github.com/winxtxrgit"><img src="https://avatars.githubusercontent.com/u/291974483?s=96" width="48" height="48" alt="winxtxrgit" /></a>
<a href="https://github.com/MarioACo"><img src="https://avatars.githubusercontent.com/u/81332478?s=96" width="48" height="48" alt="MarioACo" /></a>
<a href="https://github.com/maayaankk"><img src="https://avatars.githubusercontent.com/u/67364983?s=96" width="48" height="48" alt="maayaankk" /></a>
<a href="https://github.com/Ayush-kukrety"><img src="https://avatars.githubusercontent.com/u/165197192?s=96" width="48" height="48" alt="Ayush-kukrety" /></a>
<a href="https://github.com/sangleshubham"><img src="https://avatars.githubusercontent.com/u/37057102?s=96" width="48" height="48" alt="sangleshubham" /></a>
<a href="https://github.com/Goldloli"><img src="https://avatars.githubusercontent.com/u/39011904?s=96" width="48" height="48" alt="Goldloli" /></a>
<a href="https://github.com/yigitbuyukeren"><img src="https://avatars.githubusercontent.com/u/258672308?s=96" width="48" height="48" alt="yigitbuyukeren" /></a>
<a href="https://github.com/sogav21"><img src="https://avatars.githubusercontent.com/u/223452947?s=96" width="48" height="48" alt="sogav21" /></a>
<a href="https://github.com/XanorCODE"><img src="https://avatars.githubusercontent.com/u/59266523?s=96" width="48" height="48" alt="XanorCODE" /></a>
<a href="https://github.com/PRASTUTI0725"><img src="https://avatars.githubusercontent.com/u/177038417?s=96" width="48" height="48" alt="PRASTUTI0725" /></a>
<a href="https://github.com/shaktimaan00"><img src="https://avatars.githubusercontent.com/u/97835032?s=96" width="48" height="48" alt="shaktimaan00" /></a>
<a href="https://github.com/sanketpatel32"><img src="https://avatars.githubusercontent.com/u/77952740?s=96" width="48" height="48" alt="sanketpatel32" /></a>
<a href="https://github.com/wahkeren"><img src="https://avatars.githubusercontent.com/u/26890683?s=96" width="48" height="48" alt="wahkeren" /></a>
<a href="https://github.com/abdelhadi703"><img src="https://avatars.githubusercontent.com/u/207746824?s=96" width="48" height="48" alt="abdelhadi703" /></a>
<a href="https://github.com/arindammaity467"><img src="https://avatars.githubusercontent.com/u/216591626?s=96" width="48" height="48" alt="arindammaity467" /></a>
<a href="https://github.com/wahyusmktel"><img src="https://avatars.githubusercontent.com/u/99480903?s=96" width="48" height="48" alt="wahyusmktel" /></a>
<a href="https://github.com/andretorresdg"><img src="https://avatars.githubusercontent.com/u/43342188?s=96" width="48" height="48" alt="andretorresdg" /></a>
<a href="https://github.com/Ryuto-dev"><img src="https://avatars.githubusercontent.com/u/135297197?s=96" width="48" height="48" alt="Ryuto-dev" /></a>
<a href="https://github.com/moamen-ui"><img src="https://avatars.githubusercontent.com/u/23304602?s=96" width="48" height="48" alt="moamen-ui" /></a>
<a href="https://github.com/markrobn"><img src="https://avatars.githubusercontent.com/u/176582616?s=96" width="48" height="48" alt="markrobn" /></a>
<a href="https://github.com/shahemtiaj"><img src="https://avatars.githubusercontent.com/u/92231750?s=96" width="48" height="48" alt="shahemtiaj" /></a>
<a href="https://github.com/akshaytheflash"><img src="https://avatars.githubusercontent.com/u/218779263?s=96" width="48" height="48" alt="akshaytheflash" /></a>
<a href="https://github.com/yashnimde-ship-it"><img src="https://avatars.githubusercontent.com/u/236161965?s=96" width="48" height="48" alt="yashnimde-ship-it" /></a>
<a href="https://github.com/vfes123"><img src="https://avatars.githubusercontent.com/u/158533157?s=96" width="48" height="48" alt="vfes123" /></a>
<a href="https://github.com/Paarth2006"><img src="https://avatars.githubusercontent.com/u/98110318?s=96" width="48" height="48" alt="Paarth2006" /></a>
<a href="https://github.com/erendirek"><img src="https://avatars.githubusercontent.com/u/68911665?s=96" width="48" height="48" alt="erendirek" /></a>
<a href="https://github.com/daTuzzo"><img src="https://avatars.githubusercontent.com/u/123642701?s=96" width="48" height="48" alt="daTuzzo" /></a>
<a href="https://github.com/TimHerder"><img src="https://avatars.githubusercontent.com/u/134063417?s=96" width="48" height="48" alt="TimHerder" /></a>
<a href="https://github.com/ds1s1s1"><img src="https://avatars.githubusercontent.com/u/345260045?s=96" width="48" height="48" alt="ds1s1s1" /></a>
<a href="https://github.com/AminAskariX"><img src="https://avatars.githubusercontent.com/u/146636199?s=96" width="48" height="48" alt="AminAskariX" /></a>
<a href="https://github.com/claude"><img src="https://avatars.githubusercontent.com/u/81847?s=96" width="48" height="48" alt="claude" /></a>
<a href="https://github.com/codex"><img src="https://avatars.githubusercontent.com/u/267193182?s=96" width="48" height="48" alt="codex" /></a>
<a href="https://github.com/google-antigravity"><img src="https://avatars.githubusercontent.com/u/242056456?s=96" width="48" height="48" alt="google-antigravity" /></a>
<a href="https://github.com/cursoragent"><img src="https://avatars.githubusercontent.com/u/199161495?s=96" width="48" height="48" alt="cursoragent" /></a>
<a href="https://github.com/apps/copilot-swe-agent"><img src="https://avatars.githubusercontent.com/in/1143301?s=96" width="48" height="48" alt="Copilot" /></a>
<a href="https://github.com/apps/sentry"><img src="https://avatars.githubusercontent.com/in/12637?s=96" width="48" height="48" alt="sentry[bot]" /></a>
</p>
<!-- contributors:end -->

## 📄 License

[AGPL-3.0](LICENSE) © Jason Ng
