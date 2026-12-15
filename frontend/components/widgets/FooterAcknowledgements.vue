<template>
  <!-- Acknowledgement tab content inside FooterAboutSheet.vue. -->
  <div class="space-y-5">
    <p class="text-sm text-muted-foreground leading-relaxed">{{ t('acknowledgement.Note1') }}</p>

    <!-- One section per group: heading, description, then its items -->
    <section v-for="group in ACKNOWLEDGEMENT_GROUPS" :key="group.id" class="space-y-2">
      <div class="space-y-0.5">
        <h3 class="text-sm font-medium">{{ t(`acknowledgement.groups.${group.id}.title`) }}</h3>
        <p class="text-xs text-muted-foreground">{{ t(`acknowledgement.groups.${group.id}.description`) }}</p>
      </div>
      <ul class="grid grid-cols-1 gap-2 list-none p-0">
        <li v-for="item in group.items" :key="item.name">
          <!-- With a note the row grows: icons stay on the name's line, the note wraps in full -->
          <Button v-if="item.link" variant="outline" size="sm" as-child
            :class="['w-full justify-start', item.note && 'h-auto py-2 items-start whitespace-normal']">
            <a :href="item.link" target="_blank" rel="noopener">
              <Smile />
              <span v-if="item.note" class="flex-1 min-w-0 flex flex-col gap-0.5 text-left">
                <span class="truncate text-xs">{{ item.name }}</span>
                <span class="text-xs font-normal text-muted-foreground break-words">{{ item.note }}</span>
              </span>
              <span v-else class="flex-1 text-left truncate text-xs">{{ item.name }}</span>
              <ExternalLink class="opacity-50" />
            </a>
          </Button>
          <div v-else
            :class="['flex gap-2 px-3 text-sm rounded-md border bg-card text-foreground/80',
              item.note ? 'items-start py-2' : 'items-center h-8']">
            <Smile class="size-4 text-muted-foreground shrink-0" />
            <span v-if="item.note" class="min-w-0 flex flex-col gap-0.5">
              <span class="truncate text-xs">{{ item.name }}</span>
              <span class="text-xs text-muted-foreground break-words">{{ item.note }}</span>
            </span>
            <span v-else class="truncate text-xs">{{ item.name }}</span>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
// Lazy Acknowledgement tab for the Footer's About sheet, rendering the
// grouped registry in data/acknowledgements.js.
import { useI18n } from 'vue-i18n';
import { Button } from '@/components/ui/button';
import { ExternalLink, Smile } from '@lucide/vue';
import { ACKNOWLEDGEMENT_GROUPS } from '@/data/acknowledgements.js';

const { t } = useI18n();
</script>
