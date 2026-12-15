// Ties the Footer's About sheet to `?about=<tab>` (utils/about-link.js):
// arriving with it opens the sheet on that tab; while the sheet is open the
// address bar carries its tab (router.replace), and closing it drops the
// parameter. Home and ToolPage stay cached with a Footer each, so only the
// Footer of the page on screen — active, and its route name still current —
// reads or writes the URL. Each direction fires on its own side's change and
// writes only a differing value, so the two never echo each other.

import { watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { aboutQuery, parseAboutTab } from '../utils/about-link.js';
import { useRouteActive } from './use-route-active.js';

// isOpen / tab: the sheet's state (refs); open(tab): shows it on that tab.
export const useAboutLink = ({
  isOpen, tab, open, route = useRoute(), router = useRouter(), active = useRouteActive(),
}) => {
  const ownName = route.name;
  const onOwnRoute = () => active.value && route.name === ownName;

  // URL → sheet: a link's tab, on arrival or on return to a cached page.
  watch([() => (onOwnRoute() ? parseAboutTab(route.query.about) : null), () => route.path], ([linked]) => {
    if (linked) open(linked);
  }, { immediate: true });

  // Sheet → URL.
  watch([isOpen, tab], ([shown, current]) => {
    if (!onOwnRoute()) return;
    const query = aboutQuery(route.query, shown ? current : null);
    if (query) router.replace({ path: route.path, query, hash: route.hash });
  });
};
