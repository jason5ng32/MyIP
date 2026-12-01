<!--
  Share Poster dialog for Cyber Archetype Atlas. Renders a standalone
  magazine-grade poster card in Cyber Dark or Editorial Light style featuring
  the character's line in a speech bubble above the archetype totem, code
  wordmark, archetype name, its rarity (when known), the portrait panel, a
  one-row-per-axis strip (label chip, both poles around a dot-only position
  bar, the resolved one carrying the lean), traits, a QR code to
  the site (when `VITE_SITE_URL` is set) and a project credit line, captured
  via html-to-image (`useScreenshot`). The resolved poster colours are bound
  once on the capture root as `--poster-*` properties; children colour
  themselves with classes. On a narrow screen the preview is scaled to fit;
  the saved image is not.
-->

<template>
    <Dialog v-model:open="open">
        <DialogContent :title="t('cyberatlas.poster.dialogTitle')" class="sm:max-w-3xl max-h-[92dvh] overflow-y-auto">
            <DialogHeader :icon="Share2" :title="t('cyberatlas.poster.dialogTitle')" />

            <div class="flex flex-col md:flex-row items-center md:items-start gap-6">
                <!-- Left: standalone share poster card. One wider than the dialog is
                     scaled down for preview only: the transform sits on a wrapper, so
                     the capture root keeps its own size -->
                <div ref="fitRef" class="w-full md:w-auto shrink-0 flex justify-center">
                    <div :style="previewBoxStyle">
                        <div class="w-max origin-top-left" :style="previewScaleStyle">
                            <div ref="posterRef" data-screenshot-root
                                class="w-89 sm:w-96 shrink-0 rounded-2xl border border-(--poster-frame) text-(--poster-text) overflow-hidden p-4.5 space-y-3 select-none"
                                :style="posterRootStyle">
                                <!-- Top editorial header + Clan pill -->
                                <div class="flex items-center justify-between gap-3">
                                    <div class="min-w-0 flex-1">
                                        <div v-if="shouldRenderNickname" class="flex items-center gap-2 min-w-0">
                                            <img v-if="shouldRenderAvatar" :src="avatarSrc" alt="" referrerpolicy="no-referrer"
                                                class="size-7 rounded-full object-cover shrink-0" @error="avatarLoadFailed = true" />
                                            <span v-else class="size-2 rounded-full shrink-0 bg-(--poster-primary)" aria-hidden="true" />
                                            <div class="min-w-0 flex-1">
                                                <p class="block text-xs font-bold leading-tight truncate m-0 text-(--poster-text)"
                                                    :title="userDisplayName">
                                                    {{ userDisplayName }}
                                                </p>
                                                <p class="block text-[10.5px] font-medium leading-tight truncate m-0 mt-0.5 text-(--poster-muted)">
                                                    {{ t('cyberatlas.poster.headerTitle') }}
                                                </p>
                                            </div>
                                        </div>

                                        <div v-else class="flex items-center gap-1.5 min-w-0">
                                            <img v-if="shouldRenderAvatar" :src="avatarSrc" alt="" referrerpolicy="no-referrer"
                                                class="size-4 rounded-full object-cover shrink-0" @error="avatarLoadFailed = true" />
                                            <span v-else class="size-2 rounded-full shrink-0 bg-(--poster-primary)" aria-hidden="true" />
                                            <span class="text-xs font-bold tracking-wide truncate text-(--poster-text)">
                                                {{ t('cyberatlas.poster.headerTitle') }}
                                            </span>
                                        </div>
                                    </div>

                                    <span
                                        class="shrink-0 inline-flex items-center whitespace-nowrap rounded-full border border-(--poster-pill-border) bg-(--poster-pill-bg) px-2.5 py-0.5 text-[10px] font-semibold text-(--poster-pill-text)">
                                        {{ copy.clanName }}
                                    </span>
                                </div>

                                <!-- Hero: the character's line + spotlight full-body character + code wordmark + name -->
                                <div class="flex flex-col items-center text-center space-y-1.5">
                                    <!-- The character's line in a speech bubble whose tail points down at it; the
                                         padding leaves the tail room, the opaque fill hides its overlap -->
                                    <div class="max-w-[92%] pb-2">
                                        <div class="relative rounded-2xl border border-(--poster-frame) bg-(--poster-bubble-bg) px-3.5 py-2">
                                            <span aria-hidden="true"
                                                class="absolute left-1/2 -bottom-1.5 size-3 -translate-x-1/2 rotate-45 border-r border-b border-(--poster-frame) bg-(--poster-bubble-bg)" />
                                            <p class="relative text-sm font-semibold leading-snug text-balance m-0 text-(--poster-text)">
                                                {{ copy.quote }}
                                            </p>
                                        </div>
                                    </div>

                                    <!-- Drawn onto the saved PNG by useScreenshot (WebKit drops it from the snapshot) -->
                                    <ArchetypeTotem :code="evaluation.code" :size="210" decorative eager data-screenshot-overlay />

                                    <!-- The indent balances the trailing letter-spacing so the code stays centred -->
                                    <p class="font-mono text-2xl font-black leading-none tracking-[0.2em] indent-[0.2em] m-0 text-(--poster-code)">
                                        {{ copy.code }}
                                    </p>

                                    <h3 class="text-xl font-bold tracking-tight leading-snug m-0 text-(--poster-text)">
                                        {{ copy.name }}
                                    </h3>

                                    <!-- Rarity from the archetype tally, when known -->
                                    <p v-if="rarityLabel" class="text-[11px] leading-none m-0 text-(--poster-text-secondary)/50">
                                        {{ rarityLabel }}
                                    </p>
                                </div>

                                <!-- Portrait: our read of the visitor -->
                                <div class="rounded-xl border border-(--poster-panel-border) bg-(--poster-panel-bg) px-3.5 py-2.5">
                                    <p class="text-[11.5px] leading-relaxed m-0 text-(--poster-text-secondary)">
                                        {{ copy.portrait }}
                                    </p>
                                </div>

                                <!-- Axis strip, one row per axis in one grid (so chips, poles and bars
                                     line up): label chip, low pole, position bar (centre tick + dot at
                                     the score), high pole; the resolved pole carries the lean -->
                                <div class="grid grid-cols-[auto_auto_minmax(2.5rem,1fr)_auto] items-center gap-x-2 gap-y-2.5 rounded-xl border border-(--poster-panel-border) bg-(--poster-panel-bg) p-2.5 leading-none whitespace-nowrap">
                                    <template v-for="axis in evaluation.axisList" :key="axis.key">
                                        <span class="rounded px-1.5 py-1 text-center text-[10px] bg-(--poster-pill-bg) text-(--poster-pill-text)">
                                            {{ t(`cyberatlas.axes.${axis.key}.name`) }}
                                        </span>

                                        <template v-for="side in ['low', 'high']" :key="side">
                                            <div v-if="side === 'high'" class="relative h-1 rounded-full bg-(--poster-track)" aria-hidden="true">
                                                <span class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-(--poster-tick)" />
                                                <span class="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--poster-accent)"
                                                    :style="{ left: `${axis.score}%` }" />
                                            </div>
                                            <span v-if="(side === 'high') === axis.isHigh"
                                                class="text-[11px] font-semibold text-(--poster-text)" :class="{ 'text-end': side === 'low' }">
                                                <!-- The lean sits on the outer side, mirrored around the bar -->
                                                <template v-if="side === 'low'">
                                                    <span class="font-mono tabular-nums text-(--poster-accent)">{{ t('cyberatlas.format.percent', { pct: axis.pct }) }}</span> {{ t(`cyberatlas.axes.${axis.key}.low`) }}
                                                </template>
                                                <template v-else>
                                                    {{ t(`cyberatlas.axes.${axis.key}.high`) }} <span class="font-mono tabular-nums text-(--poster-accent)">{{ t('cyberatlas.format.percent', { pct: axis.pct }) }}</span>
                                                </template>
                                            </span>
                                            <span v-else class="text-[10px] text-(--poster-muted)" :class="{ 'text-end': side === 'low' }">
                                                {{ t(`cyberatlas.axes.${axis.key}.${side}`) }}
                                            </span>
                                        </template>
                                    </template>
                                </div>

                                <!-- 3 trait pills -->
                                <div class="flex flex-wrap items-center justify-center gap-1.5">
                                    <span v-for="trait in copy.traits" :key="trait"
                                        class="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-(--poster-panel-border) bg-(--poster-panel-bg) px-3 py-0.5 text-[11px] font-medium leading-snug text-(--poster-text-secondary)">
                                        {{ trait }}
                                    </span>
                                </div>

                                <!-- Bottom QR code strip: only with a configured site URL -->
                                <div v-if="shareTarget" class="flex items-center justify-between gap-2.5 rounded-xl border border-(--poster-panel-border) bg-(--poster-panel-bg) px-3 py-1.5">
                                    <div class="min-w-0 space-y-0.5">
                                        <p class="text-[11px] font-semibold leading-snug m-0 text-(--poster-text)">
                                            {{ t('cyberatlas.poster.scanPrompt') }}
                                        </p>
                                        <p class="text-[10px] font-mono leading-snug truncate m-0 text-(--poster-accent)">
                                            {{ shareTarget.displayUrl }}
                                        </p>
                                    </div>

                                    <div class="shrink-0 rounded-md p-0.5 bg-white" v-html="qrSvg" />
                                </div>

                                <!-- Project credit: the poster's own colours override the logo's site-theme fill -->
                                <p class="flex items-center justify-center gap-1 text-[10px] leading-none m-0 text-(--poster-muted)">
                                    <BrandIcon class="size-3 me-0! fill-(--poster-muted)!" aria-hidden="true" />
                                    {{ t('cyberatlas.poster.madeWith') }}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right: theme toggle & PNG download action -->
                <div class="flex-1 w-full space-y-4">
                    <div class="space-y-2">
                        <p class="text-xs font-medium text-muted-foreground mb-4">
                            {{ t('cyberatlas.poster.themeLabel') }}
                        </p>
                        <ToggleGroup :model-value="posterTheme" type="single" variant="outline" :spacing="2"
                            class="w-full flex-wrap" @update:model-value="setPosterTheme">
                            <ToggleGroupItem value="dark" class="h-8 rounded-full gap-1.5 flex-1 cursor-pointer">
                                <Moon class="size-3.5" />
                                {{ t('cyberatlas.poster.themeDark') }}
                            </ToggleGroupItem>
                            <ToggleGroupItem value="light" class="h-8 rounded-full gap-1.5 flex-1 cursor-pointer">
                                <Sun class="size-3.5" />
                                {{ t('cyberatlas.poster.themeLight') }}
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </div>

                    <div v-if="hasUserAvatar || hasUserNickname" class="rounded-lg border bg-muted/30 divide-y">
                        <div v-if="hasUserAvatar" class="flex items-center justify-between gap-3 px-3 py-2.5">
                            <Label for="posterShowAvatar" class="text-xs font-medium cursor-pointer">
                                {{ t('cyberatlas.poster.showAvatar') }}
                            </Label>
                            <Switch id="posterShowAvatar" v-model="showAvatar" />
                        </div>
                        <div v-if="hasUserNickname" class="flex items-center justify-between gap-3 px-3 py-2.5">
                            <Label for="posterShowNickname" class="text-xs font-medium cursor-pointer">
                                {{ t('cyberatlas.poster.showNickname') }}
                            </Label>
                            <Switch id="posterShowNickname" v-model="showNickname" />
                        </div>
                    </div>

                    <Button variant="action" class="w-full cursor-pointer" :disabled="isCapturing" @click="savePoster">
                        <Spinner v-if="isCapturing" />
                        <Download v-else class="size-4" />
                        {{ isCapturing ? t('cyberatlas.poster.savingImage') : t('cyberatlas.poster.saveImage') }}
                    </Button>
                </div>
            </div>
        </DialogContent>
    </Dialog>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useElementSize } from '@vueuse/core';
import { useMainStore } from '@/store';
import { slugifyForFilename, useScreenshot } from '@/composables/use-screenshot.js';
import { fetchWithTimeout } from '@/utils/fetch-with-timeout.js';
import { posterCssVars } from '@/utils/features/cyber-atlas/css-vars.js';
import { posterPreviewScale, resolvePosterStyle, resolveShareTarget } from '@/utils/features/cyber-atlas/poster.js';
import { renderQrSvg } from '@/utils/features/cyber-atlas/qr-code.js';
import { archetypeCopy } from '@/utils/features/cyber-atlas/archetype-copy.js';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Download, Moon, Share2, Sun } from '@lucide/vue';
import BrandIcon from '@/components/svgicons/Brand.vue';
import ArchetypeTotem from './ArchetypeTotem.vue';

// The avatar is optional on the poster: a slow host is dropped, not waited on.
const AVATAR_FETCH_TIMEOUT_MS = 4000;

const open = defineModel('open', { type: Boolean, default: false });

const props = defineProps({
    evaluation: { type: Object, required: true },
    // Formatted rarity of the archetype; empty hides it.
    rarityLabel: { type: String, default: '' },
});

const { t } = useI18n();
const store = useMainStore();
const { isCapturing, capture } = useScreenshot();

const posterRef = ref(null);
const fitRef = ref(null);

// Preview fit: the room the dialog gives vs the poster's own layout size.
const { width: fitWidth } = useElementSize(fitRef);
const { width: posterWidth, height: posterHeight } = useElementSize(posterRef, undefined, { box: 'border-box' });
const previewScale = computed(() => posterPreviewScale(fitWidth.value, posterWidth.value));
const previewScaleStyle = computed(() => (previewScale.value < 1
    ? { transform: `scale(${previewScale.value})` }
    : undefined));
// The scaled poster's footprint, so the layout follows what is shown.
const previewBoxStyle = computed(() => (previewScale.value < 1
    ? {
        width: `${posterWidth.value * previewScale.value}px`,
        height: `${posterHeight.value * previewScale.value}px`,
    }
    : undefined));
const posterTheme = ref('dark');

const userPhotoURL = computed(() => (store.isSignedIn ? String(store.user?.photoURL || '').trim() : ''));
const avatarLoadFailed = ref(false);
const hasUserAvatar = computed(() => Boolean(userPhotoURL.value) && !avatarLoadFailed.value);
const showAvatar = ref(true);
const avatarDataUrl = ref('');
const suppressAvatarForCapture = ref(false);
const shouldRenderAvatar = computed(() => hasUserAvatar.value && showAvatar.value && !suppressAvatarForCapture.value);
const avatarSrc = computed(() => avatarDataUrl.value || userPhotoURL.value);

const userDisplayName = computed(() => (store.isSignedIn ? String(store.user?.displayName ?? '').trim() : ''));
const hasUserNickname = computed(() => userDisplayName.value.length > 0);
const showNickname = ref(true);
const shouldRenderNickname = computed(() => hasUserNickname.value && showNickname.value);

let avatarFetchPromise = null;
let avatarFetchToken = 0;

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('Failed to read avatar blob'));
    reader.readAsDataURL(blob);
});

// Preload the signed-in avatar as a data: URL so html-to-image embeds it
// directly without re-fetching with cache-busting query params or Referer.
watch(userPhotoURL, (url) => {
    avatarFetchToken += 1;
    const token = avatarFetchToken;
    avatarLoadFailed.value = false;
    avatarDataUrl.value = '';
    avatarFetchPromise = null;

    if (!url) return;
    if (url.startsWith('data:')) {
        avatarDataUrl.value = url;
        return;
    }
    if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return;

    avatarFetchPromise = fetchWithTimeout(url, {
        referrerPolicy: 'no-referrer',
        mode: 'cors',
        credentials: 'omit',
        timeoutMs: AVATAR_FETCH_TIMEOUT_MS,
    })
        .then((res) => {
            if (!res.ok) throw new Error(`Avatar HTTP ${res.status}`);
            return res.blob();
        })
        .then((blob) => blobToDataUrl(blob))
        .then((dataUrl) => {
            if (token === avatarFetchToken && dataUrl.startsWith('data:')) {
                avatarDataUrl.value = dataUrl;
            }
        })
        .catch(() => {
            // Leave avatarDataUrl empty; live preview still renders userPhotoURL
            // and PNG export falls back to the clan dot (CORS, HTTP or timeout).
        });
}, { immediate: true });

const setPosterTheme = (next) => {
    if (next === 'dark' || next === 'light') posterTheme.value = next;
};

const shareTarget = computed(() => resolveShareTarget());
const posterStyle = computed(() => resolvePosterStyle(props.evaluation.clan, posterTheme.value));
const qrSvg = computed(() => (shareTarget.value
    ? renderQrSvg(shareTarget.value.shareUrl, { size: 46, quietZone: 1 })
    : ''));
const copy = computed(() => archetypeCopy(props.evaluation, t));

// The `--poster-*` colours plus the surface gradient, kept as a concrete value.
const posterRootStyle = computed(() => ({
    ...posterCssVars(posterStyle.value),
    background: posterStyle.value.background,
}));

const savePoster = async () => {
    if (!posterRef.value) return;
    await capture(posterRef.value, {
        filename: `cyber-atlas-${slugifyForFilename(props.evaluation.code)}.png`,
        trackLabel: 'CyberAtlasPoster',
        pixelRatio: 3,
        beforeCapture: async () => {
            if (avatarFetchPromise) await avatarFetchPromise;
            if (showAvatar.value && hasUserAvatar.value && !avatarDataUrl.value) {
                suppressAvatarForCapture.value = true;
                await nextTick();
                return () => {
                    suppressAvatarForCapture.value = false;
                };
            }
            await nextTick();
            return undefined;
        },
    });
};
</script>
