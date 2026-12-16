<script setup lang="ts">
const model = defineModel<string>({ required: true })
</script>

<template>
  <UInput
    v-model="model"
    type="search"
    icon="i-lucide-search"
    size="lg"
  />
</template>
