# 🧰 MyIP - Une meilleure boîte à outils IP

> [!NOTE]
> Ceci est une traduction maintenue par la communauté ; le README anglais fait foi et cette version peut être en retard sur celui-ci.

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

Une boîte à outils IP tout-en-un et open source : recherche d'IP depuis plusieurs sources, tests de connectivité, détection WebRTC et de fuites DNS, test de vitesse, MTR, vérification de la censure, Whois et plus encore — auto-hébergeable en une seule commande Docker.

👉 Démo : [https://ipcheck.ing](https://ipcheck.ing)

N'hésitez pas à mettre la démo en favori ou à déployer votre propre instance.

[![Deploy with Docker](https://raw.githubusercontent.com/jason5ng32/MyIP/main/public/github/Docker.svg)](https://hub.docker.com/r/jason5ng32/myip)

</div>

## 👀 Fonctionnalités

### 🪪 Votre IP et votre identité

* 🛜 **Cartes IP** : Détecte vos adresses IPv4 et IPv6 depuis plusieurs sources indépendantes, présentées côte à côte — pays, région, ville, ASN, organisation et fuseau horaire local de l'IP.
* 🔍 **Recherche d'IP** : Affiche les mêmes informations détaillées pour n'importe quelle adresse IP qui vous intrigue.
* 📸 **Historique des instantanés** : Enregistre les résultats des tests de la page d'accueil — informations IP, connectivité, WebRTC, test de fuite DNS, test de vitesse — sous forme d'instantané dès qu'ils changent, ou à chaque visite si vous préférez. Comparez-en deux au choix et lisez les différences ligne par ligne, comme un diff de code ; nommez ou épinglez ceux qui comptent — stocké uniquement dans votre navigateur.
* 🖥️ **Empreinte du navigateur** : Calcule l'empreinte de votre navigateur de plusieurs manières et montre ce qui vous rend identifiable.

### 🕵️ Fuites et vie privée

* 🚥 **Détection WebRTC** : Révèle l'adresse IP exposée lors des connexions WebRTC — y compris si les protections de confidentialité de votre navigateur sont actives.
* 🛑 **Test de fuite DNS** : Montre quels points de terminaison DNS résolvent vos requêtes, afin d'évaluer le risque de fuite DNS lors de l'utilisation d'un VPN ou d'un proxy.
* 🛡️ **Test de blocage des pubs et traceurs** : Vérifie ce que votre bloqueur de pubs, navigateur, filtre DNS, VPN ou routeur bloque vraiment — régies publicitaires, statistiques, traceurs sociaux, suivi des erreurs, télémétrie des fabricants d'appareils, scripts de pistage et masquage d'éléments.
* 📋 **Liste de contrôle de cybersécurité** : Une liste personnelle de 258 points de cybersécurité répartis en 12 domaines, avec progression sauvegardée dans votre navigateur.

### 📡 Tests réseau

* 🚦 **Test de connectivité** : Teste l'accessibilité de jusqu'à 60 sites de votre choix, avec la latence minimale mesurée sur plusieurs tours — plus des listes d'import sélectionnées, des packs par pays jusqu'à l'IA, les réseaux sociaux, le streaming, le jeu, le développement et plus encore. D'après les résultats, il indique si l'accès à l'Internet mondial est actuellement possible pour vous.
* 🚀 **Test de vitesse** : Mesure vos débits descendant et montant ainsi que votre latence face à des réseaux edge.
* ⏱️ **Test de latence mondiale** : Mesure le ping vers votre cible depuis des sondes du monde entier — choisissez les pays parmi toutes les sondes Globalping disponibles, regroupées par continent.
* 🚉 **Test MTR** : Lance MTR depuis des sondes réparties dans le monde pour voir la route réellement empruntée par les paquets.
* 🚧 **Test de censure** : Montre où un site web est bloqué dans le monde — et par quels moyens.
* 🚏 **Test de règles de proxy** : Vérifie que la configuration des règles de votre logiciel de proxy fonctionne comme prévu.

### 🔦 Recherches et infrastructure

* 📟 **Résolveur DNS** : Résout un domaine via plusieurs résolveurs à la fois, regroupés par pays — un moyen simple de repérer un détournement ou une contamination.
* 📓 **Recherche Whois** : Effectue des recherches Whois pour les noms de domaine, les adresses IP et les numéros d'AS.
* 🗄️ **Recherche MAC** : Identifie le fabricant et les détails derrière une adresse physique.
* 🧮 **Calculateur IP** : Calcul de sous-réseau, conversions de notation et détails d'interface IPv6 pour toute IP, préfixe, plage ou liste, le tout en local.
* 🧾 **Recherche IP groupée** : Collez des listes d'IP ou des journaux de serveur bruts (Nginx, Apache, pare-feu, CDN…) pour géolocaliser toutes leurs IP d'un coup.
* 🛰️ **Infos ASN et topologie amont** : Directement depuis chaque carte IP — les détails de l'AS, l'historique des annonces du préfixe de l'IP et les chemins amont de son ASN vers la dorsale Tier 1.
* 🛂 **Profil ASN** : Le portrait complet de n'importe quel AS — enregistrement avec la fiche Whois brute, rang mondial et taille, trafic et qualité de connexion, pays où son espace IPv4 est utilisé, chaque préfixe annoncé avec son statut RPKI, ses fournisseurs amont, pairs et clients, ainsi que les points d'échange Internet et centres de données où il est présent.
* 📶 **État des services** : Disponibilité en direct de services connus — Claude, OpenAI, GitHub, Cloudflare et d'autres — depuis leurs pages d'état officielles, avec les incidents récents.

### ✨ Plateforme

* 📤 **Rapports partageables** : Transformez vos résultats de test en rapport de diagnostic — un lien en lecture seule à expiration automatique, du Markdown prêt pour l'IA ou du JSON.
* ⌨️ **API curl** : Obtenez votre IP depuis le terminal avec une simple commande `curl`.
* 🌍 **La Terre en ligne** : Un panneau qui diffuse les pannes d'Internet mondiales au moment où elles se produisent.
* 🌗 **Mode sombre** : Suit automatiquement votre système, avec un basculement manuel.
* 📲 **PWA** : Installable comme application sur votre téléphone et comme application Chrome sur votre ordinateur.
* ⚡ **Raccourcis clavier** : Chaque fonction a le sien — appuyez sur `?` pour afficher la liste.
* 🔤 **Multilingue** : L'interface est disponible en 6 langues, et ajouter la vôtre ne demande qu'un paquet de langue.

### 🎈 Pour le plaisir

* 🧬 **Atlas des Archétypes Cyber** : Une lecture façon MBTI de votre connexion et de votre navigateur — quatre traits, un code de quatre lettres et un archétype illustré parmi 16.

## 📕 Déploiement et configuration

### Déploiement avec Docker

Une seule commande et c'est parti :

```bash
docker run -d -p 18966:18966 \
  -e MAXMIND_ACCOUNT_ID="YOUR_ACCOUNT_ID" \
  -e MAXMIND_LICENSE_KEY="YOUR_LICENSE_KEY" \
  -e ALLOWED_DOMAINS="your-domain.com" \
  --name myip --restart always \
  jason5ng32/myip:latest
```

Le programme s'exécutera sur le port 18966. Vous préférez Docker Compose ? → [Déployer avec Docker](https://docs.ipcheck.ing/developer/getting-started/deploy-with-docker)

### Déploiement avec Node.js et pnpm

Assurez-vous d'avoir Node.js 26 ou une version ultérieure, puis clonez le code :

```bash
git clone --filter=blob:none https://github.com/jason5ng32/MyIP.git
cd MyIP
```

Créez votre fichier de configuration, puis renseignez les paramètres décrits [plus bas](#configuration) :

```bash
cp .env.example .env
```

Installez et compilez. Ce projet utilise pnpm — si vous ne l'avez pas, installez-le d'abord (npm est fourni avec Node, donc cette commande fonctionne toujours) :

```bash
npm install -g pnpm
pnpm install && pnpm run build
```

Lancez :

```bash
pnpm start
```

Le programme s'exécutera sur le port 18966. Pour le garder actif avec pm2, consultez [Déployer avec Node.js](https://docs.ipcheck.ing/developer/getting-started/deploy-with-nodejs).

### Configuration

Les deux méthodes de déploiement demandent les deux mêmes paramètres :

> [!IMPORTANT]
> **Les identifiants MaxMind GeoLite2 sont requis.** Ils alimentent la géolocalisation IP et les recherches ASN — sans eux, la source MaxMind renvoie une erreur 503. Ils sont gratuits : → [Configuration MaxMind](https://docs.ipcheck.ing/developer/getting-started/maxmind-setup)

> [!WARNING]
> **`ALLOWED_DOMAINS` est requis, sauf si vous n'utilisez que `localhost`.** Indiquez le domaine ou l'adresse IP avec lequel vous ouvrez MyIP, sans `https://` ni port ; séparez plusieurs valeurs par des virgules. Sans ce paramètre, toute requête API venant d'une autre adresse reçoit un 403. → [Reverse proxy et domaines](https://docs.ipcheck.ing/developer/getting-started/reverse-proxy-and-domains)

Tout le reste — clés API optionnelles, sécurité, journalisation, Sentry, domaines de l'API curl — est documenté dans la [référence des variables d'environnement](https://docs.ipcheck.ing/developer/reference/environment-variables).

## 📖 Documentation

Les guides complets se trouvent dans le centre de documentation MyIP : **[docs.ipcheck.ing](https://docs.ipcheck.ing)**

* [Guide du développeur](https://docs.ipcheck.ing/developer) — déploiement, configuration, architecture et contribution
* [Base de connaissances](https://docs.ipcheck.ing/knowledge-base) — comment utiliser chaque outil, diagnostic réseau pas à pas et concepts réseau

## 💖 Sponsors et soutiens

MyIP est gratuit et open source, mais il fonctionne grâce à de vrais serveurs, sources de données et services. Ces entreprises l’aident à le rester, et elles font toutes de bons produits.

**Sponsors**

<a href="https://proxylane.dev/go/myip-gh"><img src="https://res.ipcheck.ing/img/proxylane_logo.png" alt="ProxyLane" height="50" /></a><br />
↳ **<a href="https://proxylane.dev/go/myip-gh">ProxyLane</a>** — Proxys résidentiels, mobiles et ISP statiques. 98,7 % des IP sont jugées à faible risque par Scamalytics. Code MYIP30 : 30 % de réduction.

&nbsp;

<a href="https://neon.com"><img src="https://res.ipcheck.ing/img/neon_sps.png" alt="Neon" height="50" /></a><br />
↳ **<a href="https://neon.com">Neon</a>** — Neon est un backend serverless à branches pour les applications et les agents. Construit sur Lakebase Postgres, il intègre Auth, Object Storage, Realtime, Functions et une AI Gateway.

&nbsp;

<a href="https://vps.hosting/?affid=2795"><img src="https://res.ipcheck.ing/img/vps_sps.png" alt="V.PS" height="40" /></a><br />
↳ **<a href="https://vps.hosting/?affid=2795">V.PS</a>** — VPS KVM hautes performances avec des emplacements dans le monde entier, une connectivité rapide, IPv4 et IPv6 inclus.

----

**Soutiens**

Ces soutiens fournissent gratuitement à MyIP des services ou des crédits pour les outils et l’infrastructure dont le projet dépend. Merci de soutenir l’open source.

| Soutien | Activité |
| --- | --- |
| <a href="https://www.cloudflare.com/lp/project-alexandria/"><img src="https://res.ipcheck.ing/img/cf_logo2.png" alt="Cloudflare Project Alexandria" height="30" /></a> | <sub>Réseau mondial pour le CDN, la sécurité, le DNS et les applications serverless.</sub> |
| <a href="https://osuosl.org/"><img src="https://res.ipcheck.ing/img/osl_logo.png" alt="OSU Open Source Lab" height="30" /></a> | <sub>Organisation à but non lucratif de l’Université d’État de l’Oregon qui œuvre pour l’avancement des technologies open source.</sub> |
| <a href="https://www.sentry.io"><img src="https://res.ipcheck.ing/img/sentry_logo.png" alt="Sentry" height="30" /></a> | <sub>Surveillance d’applications avec suivi des erreurs, traçage et relecture de sessions.</sub> |
| <a href="https://ipapi.is/?ref=myip"><img src="https://res.ipcheck.ing/img/ipapi_is_logo.png" alt="IPAPI.is" height="30" /></a> | <sub>API et bases de données de renseignement IP pour la géolocalisation, l’ASN, les VPN et la détection d’abus.</sub> |
| <a href="https://www.ip2location.io"><img src="https://res.ipcheck.ing/img/ip2location_logo.png" alt="IP2Location.io" height="30" /></a> | <sub>API de géolocalisation IP avec détection des proxys, VPN et hébergeurs, ainsi que la recherche WHOIS de domaines.</sub> |
| <a href="https://www.greptile.com/"><img src="https://res.ipcheck.ing/img/greptile_logo.png" alt="Greptile" height="30" /></a> | <sub>Revue de code par IA qui comprend l’ensemble de votre code.</sub> |
| <a href="https://macroscope.com/"><img src="https://res.ipcheck.ing/img/macroscope_logo.png" alt="Macroscope" height="30" /></a> | <sub>Revue de code par IA qui repère les bugs avant la production.</sub> |
| <a href="https://www.gitbook.com"><img src="https://res.ipcheck.ing/img/gitbook_logo.png" alt="GitBook" height="30" /></a> | <sub>Plateforme de documentation pour les équipes techniques.</sub> |
| <a href="https://www.1password.com"><img src="https://res.ipcheck.ing/img/1password_logo.png" alt="1Password" height="30" /></a> | <sub>Gestionnaire de mots de passe et de secrets pour les particuliers et les équipes.</sub> |

Envie de soutenir MyIP ? [Devenir sponsor](https://github.com/sponsors/jason5ng32)

## 🤝 Contribuer

Les contributions sont les bienvenues ! Nous maintenons une sélection de tâches adaptées aux débutants — chacune avec les chemins de fichiers exacts, des critères d'acceptation et des tests qui vous guident jusqu'à un build vert :

* 🏷️ [Good first issues](https://github.com/jason5ng32/MyIP/labels/good%20first%20issue) — ajouter un résolveur DNS de votre pays, enrichir les listes de sites sélectionnées, traduire le README dans votre langue, peaufiner les traductions, et plus encore
* 🌐 [TRANSLATING.md](TRANSLATING.md) — améliorez une traduction existante de l'interface, ou ajoutez l'espagnol, l'allemand ou le japonais : une nouvelle langue est fusionnée une fois **complète et relue par un locuteur natif**
* 📄 [CONTRIBUTING.md](CONTRIBUTING.md) — installation, conventions et cheminement des PR (ciblez la branche `dev`)

## 📄 Licence

[AGPL-3.0](LICENSE) © Jason Ng
