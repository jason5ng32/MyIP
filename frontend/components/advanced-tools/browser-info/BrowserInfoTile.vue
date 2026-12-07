<template>
    <!-- One fact tile: muted label, the value, an optional second line -->
    <div class="min-w-0 rounded-md bg-muted px-3 py-2.5 space-y-0.5">
        <p class="text-xs text-muted-foreground">{{ label }}</p>
        <p v-if="value" class="text-xl font-semibold leading-tight tracking-tight wrap-break-word"
            :class="mono && 'font-mono'">{{ value }}</p>
        <p v-else class="text-sm leading-7 text-muted-foreground">{{ t('browserinfo.value.notProvided') }}</p>
        <p v-if="sub" class="text-xs text-muted-foreground wrap-break-word" :class="subMono && 'font-mono'">{{ sub }}</p>
    </div>
</template>

<script setup>
// A Browser Information fact tile (hero and connection cards); an empty
// value reads "Not provided".
import { useI18n } from 'vue-i18n';

defineProps({
    label: { type: String, required: true },
    value: { type: String, default: '' },
    sub: { type: String, default: '' },
    mono: { type: Boolean, default: false },
    subMono: { type: Boolean, default: false },
});

const { t } = useI18n();
</script>
