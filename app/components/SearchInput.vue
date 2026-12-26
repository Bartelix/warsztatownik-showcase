<script setup lang="ts">
const model = defineModel<string>({ required: true })
</script>

<template>
  <ClearableInput
    v-model="model"
    type="search"
    icon="i-lucide-search"
    size="lg"
  />
</template>
