<!-- Click-to-copy coupon for an InfoBanner card: the offer line, then the
     code in a dashed chip whose icon turns into a check mark once copied.
     `inline` is the form under the note; the default, one text size smaller,
     fits on the bottom line beside the CTA. Emits `copied` after a successful write. -->
<template>
  <div class="min-w-0 max-w-full flex flex-wrap items-center gap-x-2 gap-y-1" :class="inline ? 'text-sm' : 'text-xs'">
    <span v-if="offer" class="jn-banner-price font-medium">{{ offer }}</span>
    <button type="button" @click="copy"
      :class="inline ? 'py-0.5' : 'py-1'"
      class="jn-banner-coupon inline-flex items-center gap-1.5 rounded-md border border-dashed px-2 font-mono font-medium tracking-wider cursor-pointer transition-colors">
      <span>{{ code }}</span>
      <component :is="copied ? CopyCheck : Copy" class="size-3.5 shrink-0" :class="{ 'text-success': copied }" />
    </button>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue';
import { Copy, CopyCheck } from '@lucide/vue';

const props = defineProps({
  offer: { type: String, default: '' },
  code: { type: String, required: true },
  inline: { type: Boolean, default: false },
});
const emit = defineEmits(['copied']);

const copied = ref(false);
let timer = null;

const copy = async () => {
  try {
    await navigator.clipboard.writeText(props.code);
  } catch (err) {
    console.warn('Banner coupon copy failed:', err);
    return;
  }
  emit('copied');
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => { copied.value = false; }, 3000);
};

onBeforeUnmount(() => clearTimeout(timer));
</script>

<style scoped>
.jn-banner-price {
  color: var(--banner-color);
}

.jn-banner-coupon {
  border-color: color-mix(in oklch, var(--banner-color) 50%, transparent);
  color: var(--foreground);
}

.jn-banner-coupon:hover {
  background: color-mix(in oklch, var(--banner-color) 10%, transparent);
}
</style>
