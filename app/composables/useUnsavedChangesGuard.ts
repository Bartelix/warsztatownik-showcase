import type { Ref } from 'vue'

export function useUnsavedChangesGuard(hasChanges: () => boolean | undefined, saving: Ref<boolean>) {
  const saved = ref(false)
  const leaveOpen = ref(false)
  const hasUnsavedChanges = computed(() => !saved.value && hasChanges())
  let leaveConfirmation: Promise<boolean> | undefined
  let resolveLeave: ((confirmed: boolean) => void) | undefined

  onBeforeRouteLeave(() => {
    if (saved.value) return true
    if (saving.value) return false
    if (!hasUnsavedChanges.value) return true

    if (!leaveConfirmation) {
      leaveConfirmation = new Promise<boolean>((resolve) => {
        resolveLeave = resolve
      })
      leaveOpen.value = true
    }

    return leaveConfirmation
  })

  function finishLeaveConfirmation(confirmed: boolean) {
    resolveLeave?.(confirmed)
    resolveLeave = undefined
    leaveConfirmation = undefined
    leaveOpen.value = false
  }

  watch(leaveOpen, (open) => {
    if (!open) finishLeaveConfirmation(false)
  }, { flush: 'sync' })

  function warnBeforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault()
    event.returnValue = true
  }

  if (import.meta.client) {
    watch(hasUnsavedChanges, (unsaved, _, onCleanup) => {
      if (!unsaved) return

      window.addEventListener('beforeunload', warnBeforeUnload)
      onCleanup(() => window.removeEventListener('beforeunload', warnBeforeUnload))
    }, { flush: 'sync' })
  }

  return { saved, leaveOpen, finishLeaveConfirmation }
}
