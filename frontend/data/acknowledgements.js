// The Acknowledgement tab's registry (widgets/FooterAcknowledgements.vue):
// ordered groups, each titled by `acknowledgement.groups.<id>`, holding the
// people and organisations thanked. `link` may be '' (rendered without a
// link); `note` is an optional plain-text subtitle, never i18n.

export const ACKNOWLEDGEMENT_GROUPS = [
    {
        id: 'hosting',
        items: [
            { name: 'OSU Open Source Lab', link: 'https://osuosl.org/'},
            { name: 'Project Alexandria (Cloudflare)', link: 'https://www.cloudflare.com/lp/project-alexandria/' },
        ],
    },
    {
        id: 'data',
        items: [
            { name: 'IPAPI.is', link: 'https://ipapi.is/?ref=myip' },
            { name: 'IP2Location.io', link: 'https://www.ip2location.io' },
            { name: 'ProxyCheck.io', link: 'https://proxycheck.io/' },
            { name: 'Globalping by jsDelivr', link: 'https://globalping.io/' },
            { name: 'RIPE NCC', link: 'https://stat.ripe.net/' },
            { name: 'OONI', link: 'https://ooni.org/' },
            { name: 'CAIDA', link: 'https://www.caida.org/' },
            { name: 'Digital Defense', link: 'https://digital-defense.io/' },
            { name: 'Cloudflare Speedtest', link: 'https://github.com/cloudflare/speedtest' },
        ],
    },
    {
        id: 'devTools',
        items: [
            { name: 'Sentry', link: 'https://www.sentry.io/' },
            { name: '1Password', link: 'https://www.1password.com/' },
            { name: 'Greptile', link: 'https://www.greptile.com/' },
            { name: 'Macroscope', link: 'https://macroscope.com/' },
            { name: 'GitBook', link: 'https://www.gitbook.com/' },
            { name: 'ChatGPT', link: 'https://chatgpt.com/' },
            { name: 'Claude', link: 'https://claude.ai/' },
        ],
    },
    {
        id: 'sponsors',
        items: [
            { name: 'Neon', link: 'https://neon.com/' },
            { name: 'V.PS', link: 'https://vps.hosting/?affid=2795' },
            { name: 'Proxy-Seller', link: 'https://proxy-seller.com/?partner=4FEC1644D12240F4' },
        ],
    },
    {
        id: 'friends',
        items: [
            { name: 'Setilis Hu', link: '' },
            { name: 'Seven Yu', link: 'https://github.com/dofy' },
            { name: 'Nikolai Tschacher', link: 'https://incolumitas.com/pages/about/' },
        ],
    },
];
