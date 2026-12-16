import type { WatchSource } from 'vue'

export function useSearchResultMotion(source: WatchSource<unknown>, resultsContainer = ref<HTMLElement>()) {
  const resultPositions = new WeakMap<HTMLElement, number>()
  let heightAnimation: Animation | undefined

  watch(source, async () => {
    const container = resultsContainer.value
    if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Keep leaving items at their previous positions while the other items move.
    for (const item of container.querySelectorAll<HTMLElement>('[data-search-result]')) {
      resultPositions.set(item, item.offsetTop)
    }

    const previousHeight = container.getBoundingClientRect().height
    await nextTick()
    if (resultsContainer.value !== container) return

    heightAnimation?.cancel()
    const newHeight = container.getBoundingClientRect().height
    if (previousHeight === newHeight) return

    const { overflow } = getComputedStyle(container)
    const animatedOverflow = overflow === 'visible' ? 'clip' : overflow
    heightAnimation = container.animate([
      { height: `${previousHeight}px`, overflow: animatedOverflow },
      { height: `${newHeight}px`, overflow: animatedOverflow }
    ], { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
  })

  onBeforeUnmount(() => heightAnimation?.cancel())

  function prepareLeavingResult(element: Element) {
    if (!(element instanceof HTMLElement)) return

    element.inert = true
    const top = resultPositions.get(element)
    if (top !== undefined) element.style.setProperty('--search-leave-top', `${top}px`)
  }

  return { resultsContainer, prepareLeavingResult }
}
