# 🧰 MyIP - より高機能なIPツールボックス

> [!NOTE]
> これはコミュニティによって管理されている翻訳です。英語版の README が唯一の正式な情報源であり、このページの内容は英語版より古い場合があります。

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

オープンソースのオールインワンIPツールボックスです。複数ソースからのIP確認、接続テスト、WebRTC・DNSリーク検出、スピードテスト、MTR、検閲チェック、Whois検索などに対応し、Dockerコマンド1つでセルフホストできます。

👉 デモ: [https://ipcheck.ing](https://ipcheck.ing)

ブックマークしてそのまま使うことも、ご自身の環境へデプロイすることもできます。

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 主な機能

### 🪪 IP情報とブラウザ識別

* 🛜 **IPカード**: 複数の独立したソースからIPv4 / IPv6アドレスを並列で検出し、国・地域・都市・ASN・組織名・タイムゾーンを並べて表示します。
* 🔍 **IPアドレス検索**: 任意のIPアドレスについて同じ詳細情報を照会できます。
* 📸 **スナップショット履歴**: トップページを開くたびに、IP情報・接続テスト・WebRTC・DNSリークテスト・スピードテストの結果をスナップショットとして保存します。任意の2時点を選んでコードのdiffのように行単位で差分比較でき、重要な履歴には名前付けやピン留めも行えます（すべてブラウザ内にのみ保存）。
* 🖥️ **ブラウザフィンガープリント**: 複数の手法でブラウザフィンガープリントを算出し、どの要素が識別に使われ得るかを表示します。

### 🕵️ リーク検証とプライバシー

* 🚥 **WebRTC検出**: WebRTC接続時に露出するIPアドレスや、ブラウザのプライバシー保護設定が有効かどうかを確認します。
* 🛑 **DNSリークテスト**: クエリを解決しているDNSエンドポイントを表示し、VPNやプロキシ利用時のDNSリークリスクを評価します。
* 🛡️ **広告・トラッカーブロックテスト**: 広告ブロッカー、ブラウザ、DNSフィルタ、VPN、ルーターが広告ネットワーク、アナリティクス、SNSトラッカー、エラー監視、端末メーカーのテレメトリ、追跡スクリプト、要素非表示などを実際にブロックできているかを検証します。
* 📋 **セキュリティチェックリスト**: 12分野・全258項目の個人向けサイバーセキュリティチェックリストです。進捗はブラウザ内に保存されます。

### 📡 ネットワークテスト

* 🚦 **接続性チェック**: 指定した最大60サイトへの到達性を複数回の最小レイテンシで計測します。国別パックやAI、SNS、動画配信、ゲーム、開発者向けなどの厳選インポートリストも利用でき、結果からグローバルインターネットへのアクセス可否を判定します。
* 🚀 **スピードテスト**: エッジネットワークに対するダウンロード・アップロード速度とレイテンシを計測します。
* ⏱️ **グローバルレイテンシテスト**: 世界中のプローブからターゲットへPingを実行します。利用可能なすべてのGlobalpingプローブから大陸別に国を選択できます。
* 🚉 **MTRテスト**: 世界中に分散したプローブからMTRを実行し、パケットが実際に通る経路を確認します。
* 🚧 **検閲チェック**: Webサイトが世界中のどこで、どのような手段でブロックされているかを確認します。
* 🚏 **プロキシルールテスト**: プロキシソフトのルール設定が意図どおりに動作しているかを検証します。

### 🔦 照会とインフラ調査

* 📟 **DNSリゾルバ**: 国別に整理された複数のリゾルバでドメインを同時解決し、DNSハイジャックや汚染の検知に役立てられます。
* 📓 **Whois検索**: ドメイン名、IPアドレス、AS番号のWhois情報を照会します。
* 🗄️ **MACアドレス検索**: 物理アドレスからベンダー情報や詳細を特定します。
* 🧮 **IP計算機**: 任意のIP、プレフィックス、範囲、リストに対してサブネット計算、表記変換、IPv6インターフェース詳細をローカルで計算します。
* 🧾 **一括IP検索**: IPリストや生サーバーログ（Nginx、Apache、ファイアウォール、CDNなど）を貼り付けると、含まれる全IPの位置情報を一括取得します。
* 🛰️ **ASN情報 & 上流トポロジ**: 各IPカード上で、AS詳細、該当プレフィックスの過去の経路広告履歴、そのASNからTier 1バックボーンまでの上流パスを確認できます。
* 🛂 **ASNプロファイル**: 任意のASについて、生のWhoisレコードを含む登録情報、世界ランク・規模、トラフィックと接続品質、IPv4空間の利用状況、RPKIステータス付きの全広告プレフィックス、上流・ピア・顧客、参加IXやデータセンターまで網羅的に表示します。
* 📶 **サービス稼働状況**: Claude、OpenAI、GitHub、Cloudflareなど主要サービスの公式ステータスページから現在の稼働状況と直近のインシデントを取得します。

### ✨ プラットフォーム機能

* 📤 **共有レポート**: テスト結果を診断レポートとして出力できます。自動失効付きの閲覧専用リンク、AI向けMarkdown、JSON形式に対応しています。
* ⌨️ **Curl API**: ターミナルから `curl` コマンド1つでIP情報を取得できます。
* 🌍 **Earth Online**: 世界中のインターネット障害イベントをリアルタイムで表示するパネルです。
* 🌗 **ダークモード**: システム設定に自動追従し、手動切り替えにも対応します。
* 📲 **PWA**: スマートフォンのアプリやデスクトップのChromeアプリとしてインストールできます。
* ⚡ **キーボードショートカット**: すべての機能にショートカットを用意しています（`?` キーで一覧表示）。
* 🔤 **多言語対応**: UIは6言語に対応しており、ロケールパックを1つ追加するだけで新しい言語に対応できます。

## 📕 使い方

### Dockerを使う場合

コマンド1つで起動します:

```bash
docker run -d -p 18966:18966 --name myip --restart always jason5ng32/myip:latest
```

または、このページ上部の「Deploy with Docker」ボタンをクリックしてください。

### Node環境でデプロイする場合

Node.jsがインストールされていることを確認し、リポジトリをクローンします:

```bash
git clone https://github.com/jason5ng32/MyIP.git
cd MyIP
```

依存関係をインストールしてビルドします。このプロジェクトはpnpmを使用しています。未インストールの場合は先にインストールしてください（Nodeに同梱されているnpmで導入できます）:

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

起動:

```bash
pnpm start
```

プログラムはポート `18966` で起動します。

## ⚙️ 設定

> [!IMPORTANT]
> **MaxMind GeoLite2の認証情報が必須です。** IPジオロケーションおよびASN検索に使用され、未設定の場合MaxMindソースは503を返します。無料で取得できます → [MaxMind Setup](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **実ドメインで運用する場合は `ALLOWED_DOMAINS` の設定が必須です。** バックエンドAPIの許可ホスト名リストであり、未設定だとlocalhost以外のドメインからのリクエストはすべて403になります。 → [Reverse Proxy & Domains](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e DATASET_AUTO_UPDATE="true" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

その他の設定（任意のAPIキー、セキュリティ、ログ、Sentry、curl API用ドメインなど）は [環境変数リファレンス](https://docs.ipcheck.ing/developer/reference/environment-variables) を参照してください。

## 📖 ドキュメント

詳しいガイドは MyIP Docs Center に掲載しています: **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [開発者ガイド](https://docs.ipcheck.ing/developer) — デプロイ、設定、アーキテクチャ、コントリビュート方法
* [ナレッジベース](https://docs.ipcheck.ing/knowledge-base) — 各ツールの使い方、ネットワーク診断の手順、ネットワーク基礎知識

## 🤝 コントリビュート

コントリビューションを歓迎します！初心者向けのタスクを厳選して公開しており、変更対象ファイル・受け入れ条件・テストが明記されています:

* 🏷️ [Good first issues](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue) — お住まいの国のDNSリゾルバ追加、サイトリスト追加、READMEの翻訳、翻訳のブラッシュアップなど
* 🌐 [TRANSLATING.md](TRANSLATING.md) — UIの多言語化: ロケールパックとレジストリ1行の追加で対応でき、**部分的な翻訳も最初のPRとして歓迎されます**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md) — セットアップ手順、規約、PRの流れ（宛先ブランチは `dev` です）

## 👩🏻‍💻 高度な使い方

<details>
<summary>プロキシ経由のIPと実際のIPを同時に確認するためのプロキシルール</summary>

プロキシ経由でインターネットに接続している場合、プロキシ設定に以下のルールを追加すると（ご利用のクライアントに合わせて調整してください）、実際のIPとプロキシ利用時のIPの両方を確認できます:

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

## 💖 スポンサー & サポーター

MyIPは無料のオープンソースソフトウェアですが、実際のサーバー、データソース、各種サービスの上で稼働しています。以下の企業・団体の支援によってプロジェクトが支えられています。

**スポンサー**

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>** — Neonは、アプリとエージェントのためのサーバーレスでブランチ可能なバックエンド。Lakebase Postgresを基盤に、Auth、Object Storage、Realtime、Functions、AI Gatewayを備えています。

<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4"><img src="https://res.ipcheck.ing/img/proxyseller_sps.png" alt="Proxy-Seller" height="50" /></a><br />
↳ **<a href="https://proxy-seller.com/?partner=4FEC1644D12240F4">Proxy-Seller</a>** — HTTP(S)・SOCKS5対応のプライベートレジデンシャル、モバイル（4G/5G/LTE）、ISP、データセンターIPv4/IPv6プロキシを提供。220以上のロケーションで4,700万超のレジデンシャルIP、国・都市・ISP単位の精密なターゲティング、稼働率99.7%、24時間365日サポートに対応。MyIPユーザーはプロモコード `CHECKINGIP15` で15%オフになります。

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>** — 世界各地のロケーション、高速回線、IPv4 & IPv6を備えた高性能KVM VPS。

----

**サポーター**

プロジェクトが利用するツールやインフラについて、無料サービスやクレジットをご提供いただいています。オープンソースへのご支援に感謝します。

| サポーター | 提供内容 |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>CDN、セキュリティ、DNS、サーバーレスアプリ向けのグローバルネットワーク。</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>オレゴン州立大学でオープンソース技術の発展に取り組む非営利組織。</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>エラー追跡、トレーシング、セッションリプレイを備えたアプリケーション監視。</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>ジオロケーション、ASN、VPN・不正利用検出のためのIPインテリジェンスAPIとデータベース。</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>プロキシ・VPN・ホスティング検出付きのIPジオロケーションAPIとドメインWHOIS検索。</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>コードベース全体を理解するAIコードレビュー。</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>本番前にバグを見つけるAIコードレビュー。</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>技術チーム向けドキュメントプラットフォーム。</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>個人・チーム向けのパスワード管理およびシークレット管理。</sub> |

MyIPへのスポンサーをご希望の方は [スポンサーになる](https://github.com/sponsors/jason5ng32) をご覧ください。

## 📄 ライセンス

[AGPL-3.0](LICENSE) © Jason Ng
