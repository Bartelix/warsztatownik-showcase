<script setup lang="ts">
const { to } = defineProps<{ to: string }>()
const router = useRouter()

function goBack() {
  const previous = router.options.history.state.back
  if (typeof previous === 'string' && router.resolve(previous).path === to) {
    router.back()
    return
  }

  return router.replace(to)
}
</script>

<template>
  <UButton
    type="button"
    icon="i-lucide-arrow-left"
    color="neutral"
    variant="ghost"
    class="mb-4 min-h-11 cursor-pointer"
    @click="goBack"
  >
    <slot />
  </UButton>
</template>
