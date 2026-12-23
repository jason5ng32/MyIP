<!-- Per-section banner slot. Deploy-time data in data/banners/<section>.js
     exports null, one campaign object, or up to MAX_BANNERS campaigns. Each
     keeps its own completion gate and animation; visible cards share one row
     on desktop. Kept compact, so a slot stays quieter than its section. -->
<template>
  <div :class="shownCount > 0 ? ['grid mt-3 gap-3', GRID_COLUMNS[shownCount]] : 'contents'">
    <Transition v-for="({ banner, text, pricing, coupon, icon, theme, shown }, index) in banners" :key="banner.id"
      :name="banner.transition === false ? 'jn-none' : 'fade-slide'">
      <div v-if="shown" :ref="(element) => { slots[index].element.value = element; }" :style="theme"
        :class="{ 'jn-banner-sweep': banner.sweep === true && slots[index].visible.value, 'md:flex-row md:items-center md:gap-4 md:py-5': !shared }"
        class="jn-banner min-w-0 flex flex-col items-start gap-2 rounded-lg border px-3.5 pt-3.5 pb-3">
        <!-- External campaigns carry a corner tag, kept inside the top padding
             so it never moves or covers the content. -->
        <span v-if="banner.url"
          class="absolute top-1.5 right-1.5 text-[10px] leading-none text-muted-foreground/70 select-none">
          {{ t('banner.Sponsored') }}
        </span>
        <div class="flex-1 min-w-0 mt-1">
          <h3 class="text-sm leading-5 font-semibold m-0 mb-1 flex items-start gap-1.5">
            <component :is="icon" class="jn-banner-icon size-4 mt-0.5 shrink-0" />
            {{ text.title }}
          </h3>
          <p class="text-[13px] leading-normal text-muted-foreground m-0">
            {{ text.note }}
          </p>
          <!-- A lone card's coupon sits under the note; in a shared row it
               joins the bottom line. Either way it takes the place of a price. -->
          <BannerCoupon v-if="coupon && !shared" :offer="coupon.offer" :code="coupon.code"
            class="mt-1.5" @copied="trackCoupon(banner)" />
        </div>
        <!-- Offer and action on one line, at the bottom of cards sharing a row;
             the button drops below an offer too wide to sit beside it. -->
        <div class="w-full flex flex-wrap items-center gap-x-3 gap-y-1.5"
          :class="shared ? 'mt-auto' : 'md:w-auto md:max-w-[45%]'">
          <BannerCoupon v-if="coupon && shared" :offer="coupon.offer" :code="coupon.code"
            @copied="trackCoupon(banner)" />
          <p v-else-if="pricing && !coupon"
            class="jn-banner-price m-0 min-w-0 max-w-full flex flex-wrap items-baseline gap-x-1 text-xs break-words">
            <span v-if="pricing.text" class="font-medium">{{ pricing.text }}</span>
            <template v-else>
              <span v-if="pricing.prefix">{{ pricing.prefix }}</span>
              <span class="text-base leading-5 font-semibold tabular-nums tracking-tight">{{ pricing.amount }}</span>
              <span v-if="pricing.suffix">{{ pricing.suffix }}</span>
            </template>
          </p>
          <Button variant="action" size="sm" @click="openBanner(banner)" :class="{ 'jn-banner-cta': banner.color }"
            class="ml-auto max-w-full h-auto min-h-9 md:min-h-8 gap-1 px-3 py-1 text-xs whitespace-normal [&_svg]:size-3.5 cursor-pointer">
            <span>{{ text.cta }}</span>
            <ArrowRight />
          </Button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useElementVisibility } from '@vueuse/core';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { Button } from '@/components/ui/button';
import BannerCoupon from '@/components/widgets/BannerCoupon.vue';
import { ArrowRight, Globe, Megaphone, Server, Shield, Sparkles, Zap, ShieldCheck } from '@lucide/vue';
import { trackEvent } from '@/utils/analytics';
import { bannerCopy, bannerCoupon, bannerLink, bannerPricing, bannerShown, bannerTheme, MAX_BANNERS, pickBanners } from '@/utils/banners';

const props = defineProps({
  section: { type: String, required: true },
  settled: { type: Boolean, default: true },
});

// Campaign data stays Node-loadable by using icon names instead of imports.
const ICONS = { Globe, Megaphone, Server, Shield, Sparkles, Zap, ShieldCheck };
// Desktop columns by visible card count; four cards pass through two columns
// while the row is too narrow for them.
const GRID_COLUMNS = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-2 lg:grid-cols-4',
};
const modules = import.meta.glob('../../data/banners/*.js', { eager: true });
const store = useMainStore();
const router = useRouter();
const { t } = useI18n();
const lang = computed(() => store.lang);
const banners = computed(() => pickBanners(modules, props.section).map((banner) => ({
  banner,
  text: bannerCopy(banner, lang.value),
  pricing: bannerPricing(bannerCopy(banner, lang.value).pricing),
  coupon: bannerCoupon(bannerCopy(banner, lang.value).coupon),
  icon: ICONS[banner.icon] ?? Megaphone,
  theme: bannerTheme(banner),
  shown: bannerShown(banner, props.settled),
})));
const shownCount = computed(() => banners.value.filter(({ shown }) => shown).length);
const shared = computed(() => shownCount.value > 1);
// One observer per possible card, so entering the viewport replays only that
// card's sweep, including after a settled gate.
const slots = Array.from({ length: MAX_BANNERS }, () => {
  const element = ref(null);
  const visible = useElementVisibility(element, { threshold: 0.5 });
  return { element, visible };
});

const trackCoupon = (banner) => trackEvent('Section', `BannerCoupon_${props.section}`, banner.track);

const openBanner = (banner) => {
  // Section in the event name, campaign id as label for GA4 attribution.
  trackEvent('Section', `BannerClick_${props.section}`, banner.track);
  if (banner.sheet) {
    store.setOpenSheet(banner.sheet);
  } else if (banner.to) {
    router.push(banner.to);
  } else {
    window.open(bannerLink(banner, lang.value), '_blank', 'noopener');
  }
};
</script>

<style scoped>
/* Border light sweep — a conic gradient rotating behind a ring-shaped mask,
   two laps then gone. Motion only; the resting banner is unchanged. */
@property --jn-sweep-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

.jn-banner {
  position: relative;
  border-color: color-mix(in oklch, var(--banner-color) 30%, transparent);
  background: color-mix(in oklch, var(--banner-color) 5%, transparent);
}

.jn-banner-icon,
.jn-banner-price {
  color: var(--banner-color);
}

.jn-banner-cta {
  background: var(--banner-color);
  color: var(--banner-foreground);
}

.jn-banner-cta:hover {
  background: color-mix(in oklch, var(--banner-color) 90%, transparent);
}

.jn-banner-sweep::before {
  content: '';
  position: absolute;
  /* Out by the border's width, so the ring covers the border itself. */
  inset: -1px;
  padding: 1px;
  border-radius: inherit;
  background: conic-gradient(from var(--jn-sweep-angle),
      transparent 0deg 250deg,
      color-mix(in oklch, var(--banner-color) 60%, transparent) 320deg,
      var(--banner-color) 352deg,
      transparent 360deg);
  /* Keep only the 1px ring: full box minus content box. */
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .jn-banner-sweep::before {
    animation: jn-banner-sweep 3.6s linear both;
  }
}

@keyframes jn-banner-sweep {
  0% { --jn-sweep-angle: 0deg; opacity: 0; }
  6% { opacity: 1; }
  80% { opacity: 1; }
  100% { --jn-sweep-angle: 720deg; opacity: 0; }
}

.fade-slide-enter-active {
  transition: all 0.3s ease-out;
}

.fade-slide-leave-active {
  transition: all 0.2s ease-out;
}

.fade-slide-enter-from {
  transform: translateY(10px);
  opacity: 0;
}

.fade-slide-leave-to {
  opacity: 0;
}
</style>
