const UNDO_DELAY_MS = 5000

export interface UndoableDeleteOptions {
  /** Shown in the toast while the undo window is open, e.g. "Auto zostanie usunięte." */
  message: string
  /** Performs the actual deletion once the undo window has passed without being cancelled. */
  onCommit: () => Promise<void>
  /** Runs when the delete is cancelled — by "Cofnij" or because onCommit threw — to roll back any optimistic UI change. */
  onCancel?: () => void
}

interface UndoableActionOptions {
  message: string
  icon: string
  errorMessage: string
  onCommit: () => Promise<void>
  onCancel?: () => void
}

export function useUndoableAction() {
  const toast = useToast()

  function scheduleAction({ message, icon, errorMessage, onCommit, onCancel }: UndoableActionOptions) {
    let pending = true

    const timer = setTimeout(async () => {
      pending = false
      toast.remove(notification.id)
      try {
        await onCommit()
      } catch {
        onCancel?.()
        toast.add({
          title: errorMessage,
          color: 'error',
          icon: 'i-lucide-triangle-alert'
        })
      }
    }, UNDO_DELAY_MS)

    const notification = toast.add({
      title: message,
      icon,
      duration: UNDO_DELAY_MS,
      actions: [{
        label: 'Cofnij',
        color: 'neutral',
        variant: 'outline',
        onClick: () => {
          if (!pending) return
          pending = false
          clearTimeout(timer)
          onCancel?.()
        }
      }]
    })
  }

  return { scheduleAction }
}

export function useUndoableDelete() {
  const { scheduleAction } = useUndoableAction()

  function scheduleDelete(options: UndoableDeleteOptions) {
    scheduleAction({
      ...options,
      icon: 'i-lucide-trash-2',
      errorMessage: 'Nie udało się usunąć. Spróbuj ponownie.'
    })
  }

  return { scheduleDelete }
}
