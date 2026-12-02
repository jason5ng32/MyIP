// `?about=<tab>` (data/url-params.js, kind `ui`): a shareable link to one tab
// of the Footer's About sheet. Footer.vue opens the sheet from it and keeps it
// in the address bar while the sheet is open; the router's beforeEach strips
// a value that names no tab.

export const ABOUT_PARAM = 'about';

// The sheet's tabs, in display order (widgets/FooterAboutSheet.vue).
export const ABOUT_TABS = Object.freeze(['about', 'acknowledgement', 'changelog']);

// A raw query value → its tab, or null. Exact lowercase ids only; a repeated,
// empty or valueless parameter names none.
export const parseAboutTab = (raw) => (typeof raw === 'string' && ABOUT_TABS.includes(raw) ? raw : null);

// `query` carrying `tab` (null = no parameter), or null when it already does.
// Other parameters keep their values and order.
export const aboutQuery = (query = {}, tab = null) => {
  if (tab ? query[ABOUT_PARAM] === tab : !Object.hasOwn(query, ABOUT_PARAM)) return null;
  if (tab) return { ...query, [ABOUT_PARAM]: tab };
  return Object.fromEntries(Object.entries(query).filter(([name]) => name !== ABOUT_PARAM));
};

// Router redirect: the location without an `about` that names no tab, or
// null when there is nothing to strip. The hash rides along.
export const resolveAboutLink = ({ path, query = {}, hash = '' } = {}) => {
  if (!query || !Object.hasOwn(query, ABOUT_PARAM) || parseAboutTab(query[ABOUT_PARAM])) return null;
  const location = { path, query: aboutQuery(query, null) };
  if (hash) location.hash = hash;
  return location;
};
