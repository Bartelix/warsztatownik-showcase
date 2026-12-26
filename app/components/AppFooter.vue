<script setup lang="ts">
const year = new Intl.DateTimeFormat('pl-PL', {
  year: 'numeric',
  timeZone: 'Europe/Warsaw'
}).format()
</script>

<template>
  <footer class="border-t border-default py-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-center text-xs text-muted">
    <p>Powered by 2B IT · {{ year }}</p>
  </footer>
</template>
