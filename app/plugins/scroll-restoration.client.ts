export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()

  nuxtApp.hook('app:mounted', () => {
    const scrollBehavior = router.options.scrollBehavior
    if (!scrollBehavior) return

    window.history.scrollRestoration = 'manual'
    router.options.scrollBehavior = async (to, from, savedPosition) => {
      // Nuxt waits for the destination page to finish rendering before applying scroll.
      const position = await scrollBehavior(to, from, savedPosition)
      if (!savedPosition || typeof savedPosition.top !== 'number') return position
      if (position === false && to.path !== from.path) return false
      if (router.currentRoute.value !== to) return false

      const top = savedPosition.top
      const canReachPosition = () => {
        const element = document.scrollingElement
        return !element || top <= element.scrollHeight - element.clientHeight + 1
      }

      if (!canReachPosition()) {
        // Lazy content can still increase the height after the page has mounted.
        const shouldRestore = await new Promise<boolean>((resolve) => {
          function finish(restore: boolean) {
            observer.disconnect()
            window.clearTimeout(timeout)
            stopWatchingRoute()
            window.removeEventListener('wheel', cancel)
            window.removeEventListener('touchmove', cancel)
            window.removeEventListener('keydown', cancel)
            window.removeEventListener('resize', checkPosition)
            resolve(restore)
          }

          function checkPosition() {
            if (canReachPosition()) finish(true)
          }

          const cancel = () => finish(false)
          const observer = new ResizeObserver(checkPosition)
          const timeout = window.setTimeout(() => finish(true), 3000)
          const stopWatchingRoute = router.afterEach((_to, _from, failure) => {
            if (!failure) cancel()
          })

          window.addEventListener('wheel', cancel, { passive: true })
          window.addEventListener('touchmove', cancel, { passive: true })
          window.addEventListener('keydown', cancel)
          window.addEventListener('resize', checkPosition)
          observer.observe(document.body)
        })
        if (!shouldRestore || router.currentRoute.value !== to) return false
      }

      return { ...savedPosition, behavior: 'instant' }
    }
  })
})
