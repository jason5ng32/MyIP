// Runs the homepage tests a tool page depends on (utils/home-tests.js) with
// the app's router and stored preferences. While a trip to a Home that never
// mounted lasts, a toast names the tool and offers "Back now" to the page the
// trip started from; it closes when the trip ends.

import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TOOL_BY_SLUG } from '../data/tools.js';
import { runMissingHomeTests as runHomeTests } from '../utils/home-tests.js';

export const HOME_TESTS_TRIP_TOAST_ID = 'home-tests-trip';

export const useHomeTests = ({
    slug, store, router = useRouter(), t = useI18n().t, run = runHomeTests,
}) => {
    const onTripStart = ({ origin }) => {
        const titleKey = TOOL_BY_SLUG.get(slug)?.titleKey;
        store.queueToast({
            id: HOME_TESTS_TRIP_TOAST_ID,
            style: 'text-info',
            title: t('alert.HomeTestsTripTitle', { tool: titleKey ? t(titleKey) : '' }),
            message: t('alert.HomeTestsTripMessage'),
            duration: Infinity,
            action: { label: t('alert.HomeTestsTripBack'), to: origin },
        });
    };

    const onTripEnd = () => store.cancelToast(HOME_TESTS_TRIP_TOAST_ID);

    const runMissingHomeTests = (missing) => run(router, missing, {
        prefs: store.userPreferences,
        onTripStart,
        onTripEnd,
    });

    return { runMissingHomeTests };
};
