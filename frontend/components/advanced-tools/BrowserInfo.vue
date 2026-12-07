<template>
    <div class="browser-info-section my-4 space-y-4">
        <p class="text-sm text-muted-foreground">{{ t('browserinfo.Note') }}</p>

        <Transition name="slide-fade" mode="out-in">
            <!-- Running / error state; the chunk phase before it shows
                 ToolLoadingSkeleton instead. -->
            <div v-if="status !== 'finished' || !info" class="flex justify-center py-12 text-sm">
                <p v-if="status === 'error'" class="text-destructive">{{ t('browserinfo.calError') }}</p>
                <Spinner v-else class="size-6 text-info" />
            </div>

            <div v-else id="browserInfoResult" class="space-y-4">
                <BrowserInfoHero :hero="info.hero" />
                <BrowserInfoConnection v-if="info.connection" :connection="info.connection" />

                <!-- Parameter groups + feature support, two columns from lg -->
                <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <BrowserInfoGroupCard v-for="group in info.groups" :key="group.id"
                        :group="group" :icon="GROUP_ICONS[group.id]" />
                    <BrowserInfoFeatures :features="info.features" />
                </div>

                <BrowserInfoFingerprint :fingerprint="info.fingerprint" />
            </div>
        </Transition>
    </div>
</template>

<script setup>
// Browser Information: what this browser reports, the connection to a public
// test endpoint, and how stable parameters combine into a fingerprint.
// Collection lives in use-browser-info.js; runs once on mount.
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppWindow, Languages, Monitor, Cpu, Cookie } from '@lucide/vue';
import { Spinner } from '@/components/ui/spinner';
import { useBrowserInfo } from '@/composables/use-browser-info.js';
import BrowserInfoHero from './browser-info/BrowserInfoHero.vue';
import BrowserInfoConnection from './browser-info/BrowserInfoConnection.vue';
import BrowserInfoGroupCard from './browser-info/BrowserInfoGroupCard.vue';
import BrowserInfoFeatures from './browser-info/BrowserInfoFeatures.vue';
import BrowserInfoFingerprint from './browser-info/BrowserInfoFingerprint.vue';

const GROUP_ICONS = {
    system: AppWindow,
    language: Languages,
    screen: Monitor,
    hardware: Cpu,
    privacy: Cookie,
};

const { t } = useI18n();
const { status, info, run } = useBrowserInfo();

onMounted(run);
</script>

<style scoped>
.slide-fade-enter-active,
.slide-fade-leave-active {
    transition: all 0.3s ease-out;
}
.slide-fade-enter-from {
    transform: translateY(60px);
    opacity: 0;
}
.slide-fade-leave-to {
    opacity: 0;
}
</style>
