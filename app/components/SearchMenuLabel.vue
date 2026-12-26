<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <span
    :key="label"
    class="search-menu-label block truncate"
  >{{ label }}</span>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .search-menu-label {
    animation: search-menu-enter 180ms ease-out;
  }

  @keyframes search-menu-enter {
    from {
      opacity: 0;
      transform: translateY(3px);
    }
  }
}
</style>
