<!-- The rendering components' raw readings and digests, collapsed by default. -->
<template>
    <Collapsible v-model:open="open">
        <CollapsibleTrigger>
            <Button variant="ghost" size="sm" class="h-7 px-2 text-xs text-muted-foreground">
                <ChevronDown class="size-3.5 transition-transform duration-200" :class="open && 'rotate-180'" />
                {{ t('browserinfo.fingerprint.rawData') }}
            </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
            <!-- One scroll box per component, so long lists (fonts) stay contained -->
            <div class="mt-2 rounded-lg border bg-card divide-y">
                <div v-for="item in components" :key="item.id" class="p-3 space-y-2">
                    <div class="flex items-center gap-2 text-xs">
                        <span class="font-medium">{{ t(`browserinfo.fingerprint.components.${item.id}`) }}</span>
                        <span v-if="item.digest" class="font-mono text-muted-foreground">{{ item.digest }}</span>
                    </div>
                    <div class="max-h-64 overflow-auto rounded bg-muted/40 p-2 space-y-0.5">
                        <div v-for="entry in flattenValue(item.raw)" :key="entry.key" class="flex gap-3 text-xs">
                            <code class="text-muted-foreground shrink-0 font-mono">{{ entry.key }}</code>
                            <span class="font-mono break-all">{{ entry.value }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </CollapsibleContent>
    </Collapsible>
</template>

<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ChevronDown } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { flattenValue } from '@/utils/features/browser-info/raw-rows.js';

defineProps({
    components: { type: Array, required: true },
});

const { t } = useI18n();
const open = ref(false);
</script>
