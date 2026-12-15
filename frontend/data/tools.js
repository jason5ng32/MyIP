// Single source of truth for the Advanced Tools: their /tools/:slug pages
// (ToolPage.vue), the card groups, the Nav, the keyboard shortcuts and the
// legacy `/?tool=<slug>` redirect (utils/legacy-tool-link.js).
//
// Entry shape:
//   slug                 — stable URL/identifier (/tools/:slug)
//   emoji                — card glyph + page / menu glyph
//   motion / fx / tone / angle — optional `<EmojiMotion>` preset overrides
//                          (utils/emoji-motion.js); omitted `motion` falls back
//                          to `'pop'`, omitted `fx` plays pure glyph motion
//   titleKey / noteKey   — i18n keys for the tool title and one-line description
//   category             — TOOL_CATEGORIES id: the card group it renders in
//   component            — lazy import of the tool's .vue (rendered by ToolPage)
//   requiresAccount      — gate: only shown when sign-in is configured
//                          (capabilities.accounts); omitted == no sign-in needed
//   requiresConfig       — gate: only shown when this capability key (or every
//                          key of an array) is true (e.g. 'cloudFlare' for the
//                          Radar-backed tools, 'ipChecking' for the IPCheck.ing
//                          API tools, plus a probe fact for the two probe tools)
//   quotaKey             — the metered feature's key in the signed-in user's
//                          quota snapshot (remoteUserInfo.quota.features)
//
// Gates decide listing only (utils/tool-availability.js); a /tools/:slug link
// opens the tool regardless.

export const ADVANCED_TOOLS = [
  { slug: 'pingtest', emoji: '⏱️', motion: 'ring', fx: 'ripple', tone: 'info', titleKey: 'pingtest.Title', noteKey: 'advancedtools.PingTestNote', category: 'network', component: () => import('@/components/advanced-tools/GlobalLatencyTest.vue') },
  { slug: 'mtrtest', emoji: '🚉', motion: 'dash', angle: 180, fx: 'streaks', tone: 'info', titleKey: 'mtrtest.Title', noteKey: 'advancedtools.MTRTestNote', category: 'network', component: () => import('@/components/advanced-tools/MtrTest.vue') },
  { slug: 'ruletest', emoji: '🚏', motion: 'swing', fx: 'spark', tone: 'success', titleKey: 'ruletest.Title', noteKey: 'advancedtools.RuleTestNote', category: 'network', component: () => import('@/components/advanced-tools/RuleTest.vue') },
  { slug: 'dnsresolver', emoji: '📟', motion: 'ring', fx: 'ripple', tone: 'success', titleKey: 'dnsresolver.Title', noteKey: 'advancedtools.DNSResolverNote', category: 'network', component: () => import('@/components/advanced-tools/DnsResolver.vue') },
  { slug: 'censorshipcheck', emoji: '🚧', motion: 'slam', fx: 'ripple', tone: 'warning', titleKey: 'censorshipcheck.Title', noteKey: 'advancedtools.CensorshipCheck', category: 'network', component: () => import('@/components/advanced-tools/CensorshipCheck.vue') },
  { slug: 'servicestatus', emoji: '📡', motion: 'swing', fx: 'ripple', tone: 'success', titleKey: 'serviceStatus.Title', noteKey: 'advancedtools.ServiceStatus', category: 'network', component: () => import('@/components/advanced-tools/ServiceStatus.vue') },
  { slug: 'browserinfo', emoji: '🖥️', motion: 'peek', fx: 'scan', tone: 'info', titleKey: 'browserinfo.Title', noteKey: 'advancedtools.BrowserInfo', category: 'network', component: () => import('@/components/advanced-tools/BrowserInfo.vue') },
  { slug: 'adblocktest', emoji: '🛡️', motion: 'dash', angle:30, fx: 'ripple', tone: 'warning', titleKey: 'adblocktest.Title', noteKey: 'advancedtools.AdblockTest', category: 'network', component: () => import('@/components/advanced-tools/AdblockTest.vue') },
  { slug: 'snapshots', emoji: '📸', motion: 'pop', fx: 'spark', tone: 'warning', titleKey: 'snapshots.Title', noteKey: 'advancedtools.Snapshots', category: 'network', component: () => import('@/components/advanced-tools/Snapshots.vue') },
  { slug: 'whois', emoji: '📓', motion: 'flip', fx: 'scan', tone: 'info', titleKey: 'whois.Title', noteKey: 'advancedtools.Whois', category: 'lookup', component: () => import('@/components/advanced-tools/Whois.vue') },
  { slug: 'asn', emoji: '🛂', motion: 'slam', fx: 'spark', tone: 'info', titleKey: 'asnprofile.Title', noteKey: 'advancedtools.AsnProfile', category: 'lookup', component: () => import('@/components/advanced-tools/AsnProfile.vue'), requiresConfig: 'cloudFlare' },
  { slug: 'macchecker', emoji: '🗄️', motion: 'peek', titleKey: 'macchecker.Title', noteKey: 'advancedtools.MacChecker', category: 'lookup', component: () => import('@/components/advanced-tools/MacChecker.vue') },
  { slug: 'ipcalculator', emoji: '🔢', motion: 'toss', fx: 'spark', tone: 'info', titleKey: 'ipcalculator.Title', noteKey: 'advancedtools.IpCalculator', category: 'lookup', component: () => import('@/components/advanced-tools/IpCalculator.vue') },
  { slug: 'bulklookup', emoji: '🧾', motion: 'toss', titleKey: 'bulklookup.Title', noteKey: 'advancedtools.BulkLookup', category: 'lookup', component: () => import('@/components/advanced-tools/BulkLookup.vue') },
  { slug: 'invisibilitytest', emoji: '🫣', motion: 'peek', fx: 'scan', tone: 'muted', titleKey: 'invisibilitytest.Title', noteKey: 'advancedtools.InvisibilityTest', category: 'deep', component: () => import('@/components/advanced-tools/InvisibilityTest.vue'), requiresConfig: ['ipChecking', 'invisibilityProbe'], requiresAccount: true, quotaKey: 'invisibility_test' },
  { slug: 'enhanceddnsleaktest', emoji: '🌀', motion: 'spin', fx: 'ripple', tone: 'info', titleKey: 'enhanceddnsleaktest.Title', noteKey: 'advancedtools.EnhancedDnsLeakTest', category: 'deep', component: () => import('@/components/advanced-tools/EnhancedDnsLeakTest.vue'), requiresConfig: ['ipChecking', 'dnsLeakProbe'], requiresAccount: true, quotaKey: 'dns_leak_test' },
  { slug: 'blocklist', emoji: '🚫', motion: 'slam', fx: 'ripple', tone: 'destructive', titleKey: 'ipblocklist.Title', noteKey: 'advancedtools.IpBlocklist', category: 'deep', component: () => import('@/components/advanced-tools/IpBlocklist.vue'), requiresConfig: 'ipChecking', requiresAccount: true, quotaKey: 'ip_hitlist' },
  { slug: 'personacheck', emoji: '🎭', motion: 'flip', fx: 'spark', tone: 'warning', titleKey: 'personacheck.Title', noteKey: 'advancedtools.PersonaCheck', category: 'deep', component: () => import('@/components/advanced-tools/PersonaCheck.vue'), requiresConfig: 'ipChecking', requiresAccount: true, quotaKey: 'persona_check' },
  { slug: 'securitychecklist', emoji: '📋', motion: 'toss', fx: 'spark', tone: 'success', titleKey: 'securitychecklist.Title', noteKey: 'advancedtools.SecurityChecklist', category: 'reference', component: () => import('@/components/advanced-tools/SecurityChecklist.vue') },
  { slug: 'cyberatlas', emoji: '🧬', motion: 'flip', fx: 'spark', tone: 'info', titleKey: 'cyberatlas.Title', noteKey: 'advancedtools.CyberAtlas', category: 'reference', component: () => import('@/components/advanced-tools/CyberAtlas.vue') },
];

// slug → entry.
export const TOOL_BY_SLUG = new Map(ADVANCED_TOOLS.map((tool) => [tool.slug, tool]));

// Card groups, in render order. Without the IPCheck.ing API and sign-in the
// 'deep' tools all fail their gates, and the group disappears.
// 'reference' holds content to read and work through, not tools that test.
export const TOOL_CATEGORIES = [
  { id: 'network', titleKey: 'advancedtools.category.network' },
  { id: 'lookup', titleKey: 'advancedtools.category.lookup' },
  { id: 'deep', titleKey: 'advancedtools.category.deep' },
  { id: 'reference', titleKey: 'advancedtools.category.reference' },
];

// Tools grouped by category in TOOL_CATEGORIES order (each keeping registry
// order); groups left empty — every tool filtered out — are dropped.
export const groupToolsByCategory = (tools) => TOOL_CATEGORIES
  .map((c) => ({ ...c, tools: tools.filter((tool) => tool.category === c.id) }))
  .filter((group) => group.tools.length > 0);
