<script setup lang="ts">
const { to } = defineProps<{ to?: string }>()
const router = useRouter()
const mounted = ref(false)

onMounted(() => {
  mounted.value = true
})

const previousPath = computed(() => {
  if (!mounted.value) return null

  const current = router.currentRoute.value
  const previous = router.options.history.state.back
  if (typeof previous !== 'string') return null

  const resolved = router.resolve(previous)
  return resolved.matched.length && resolved.path !== current.path ? resolved.path : null
})

function goBack() {
  if (previousPath.value && (!to || previousPath.value === to)) {
    router.back()
    return
  }

  if (to) return router.replace(to)
}
</script>

<template>
  <UButton
    v-if="to || previousPath"
    type="button"
    icon="i-lucide-arrow-left"
    color="neutral"
    variant="ghost"
    class="mb-4 min-h-11"
    @click="goBack"
  >
    <slot :previous-path="previousPath">
      Wróć
    </slot>
  </UButton>
</template>
