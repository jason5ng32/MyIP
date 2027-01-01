<!-- DNS Resolution: the Country / ASN / Organization cells of one answered
     address, shared by both result tables; a missing value reads "—"; cells never wrap (cellClass). -->
<template>
    <td :class="cellClass">
        <span v-if="owner?.country" class="inline-flex items-center gap-1.5">
            <Icon :icon="'circle-flags:' + owner.country.toLowerCase()" class="size-4 shrink-0" />
            {{ countryName(owner.country) }}
        </span>
        <span v-else class="text-muted-foreground">—</span>
    </td>
    <td :class="[cellClass, 'font-mono']">
        <template v-if="owner?.asn">{{ owner.asn }}</template>
        <span v-else class="font-sans text-muted-foreground">—</span>
    </td>
    <td :class="cellClass">
        <template v-if="owner?.org">{{ owner.org }}</template>
        <span v-else class="text-muted-foreground">—</span>
    </td>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import getCountryName from '@/utils/country-name.js';

defineProps({
    // { country, asn, org } from the response's ipInfo, or null.
    owner: { type: Object, default: null },
    cellClass: { type: String, default: '' },
});

const { locale } = useI18n();

const countryName = (code) => getCountryName(code, locale.value) || code;
</script>
