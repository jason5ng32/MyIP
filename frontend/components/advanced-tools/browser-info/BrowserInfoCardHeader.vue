<!-- A Browser Information card header: lucide icon + title, optional muted aside. -->
<template>
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 class="flex items-center gap-2 text-base font-semibold">
            <component :is="icon" class="size-4 shrink-0 text-muted-foreground" />
            {{ title }}
        </h2>
        <!-- Optional muted note on the right -->
        <p v-if="aside" class="text-xs text-muted-foreground">{{ aside }}</p>
    </div>
</template>

<script setup>
defineProps({
    icon: { type: [Object, Function], required: true },
    title: { type: String, required: true },
    aside: { type: String, default: '' },
});
</script>
