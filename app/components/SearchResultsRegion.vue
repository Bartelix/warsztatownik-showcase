<script setup lang="ts">
const props = defineProps<{
  busy: boolean
  pending: boolean
  previousRowCount?: number
  loaderClass?: string
  loaderLabel?: string
}>()
const showLoader = ref(false)
const viewportHeight = ref(0)
const skeletonRowCount = computed(() => {
  const viewportLimit = Math.min(8, Math.max(2, Math.floor(viewportHeight.value / 120)))
  return Math.min(viewportLimit, Math.max(1, props.previousRowCount ?? 3))
})

watch(showLoader, (visible, _, onCleanup) => {
  if (!visible) return

  const viewport = window.visualViewport
  const resizeTarget = viewport ?? window
  function updateViewportHeight() {
    viewportHeight.value = viewport?.height ?? window.innerHeight
  }

  updateViewportHeight()
  resizeTarget.addEventListener('resize', updateViewportHeight)
  onCleanup(() => resizeTarget.removeEventListener('resize', updateViewportHeight))
})

onMounted(() => {
  watch([() => props.busy, () => props.pending], ([busy, pending], _, onCleanup) => {
    if (!busy) {
      showLoader.value = false
      return
    }
    if (!pending || showLoader.value) return

    const skeletonTimer = setTimeout(() => {
      showLoader.value = true
    }, 1000)
    onCleanup(() => clearTimeout(skeletonTimer))
  }, { immediate: true })
})
</script>

<template>
  <div class="grid">
    <div
      :inert="busy"
      :aria-busy="busy"
      class="col-start-1 row-start-1 min-w-0 self-start motion-safe:transition-[opacity,filter]"
      :class="{ 'blur-[1.5px]': busy, 'opacity-55': busy && !showLoader, 'opacity-0': showLoader }"
    >
      <slot />
    </div>

    <div
      role="status"
      class="pointer-events-none col-start-1 row-start-1 grid min-w-0 self-start motion-safe:transition-[grid-template-rows] motion-safe:duration-150"
      :class="showLoader ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
    >
      <div class="min-h-0 overflow-hidden">
        <Transition name="search-loader">
          <div
            v-if="showLoader"
            class="grid gap-1.5"
            :class="loaderClass"
          >
            <span class="sr-only">{{ loaderLabel ?? 'Trwa wyszukiwanie' }}</span>
            <div
              v-for="row in skeletonRowCount"
              :key="row"
              aria-hidden="true"
              class="flex items-center gap-3 rounded-lg border border-default bg-default p-2.5"
              :style="{ '--wave-delay': `${(row - 1) * 120}ms` }"
            >
              <span class="search-placeholder size-9 shrink-0 rounded-lg bg-elevated" />
              <div class="grid flex-1 gap-2">
                <span class="search-placeholder h-3 w-2/5 rounded-full bg-elevated" />
                <span class="search-placeholder h-2.5 w-3/5 rounded-full bg-elevated" />
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .search-loader-enter-active,
  .search-loader-leave-active {
    transition: opacity 150ms ease;
  }

  .search-loader-enter-from,
  .search-loader-leave-to {
    opacity: 0;
  }

  .search-placeholder {
    position: relative;
    overflow: hidden;
  }

  .search-placeholder::after {
    position: absolute;
    inset: 0;
    background: linear-gradient(100deg, transparent 10%, var(--ui-bg) 50%, transparent 90%);
    content: '';
    animation: search-placeholder-wave 1.4s ease-in-out var(--wave-delay) infinite both;
  }

  @keyframes search-placeholder-wave {
    0% { transform: translateX(-100%); }
    75%, 100% { transform: translateX(100%); }
  }
}
</style>
