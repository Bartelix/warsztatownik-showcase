import type { Ref } from 'vue'

const stateKey = 'warsztatownikViewId'
const maxSavedViews = 30
const savedViews = new Map<string, { path: string, context: string, state: object }>()

export function useHistoryViewState<T extends object>(defaults: T, workshopId: Ref<string | null | undefined>) {
  if (import.meta.server) return shallowReactive(defaults)

  const path = useRoute().path
  const router = useRouter()
  const user = useSupabaseUser()
  const context = computed(() => user.value?.sub && workshopId.value ? `${user.value.sub}:${workshopId.value}` : null)
  const history = window.history
  const previousId = history.state?.[stateKey]
  const saved = typeof previousId === 'string' ? savedViews.get(previousId) : undefined
  const restored = saved?.path === path && saved.context === context.value ? saved : undefined
  const state = shallowReactive(restored ? { ...restored.state } as T : defaults)

  onMounted(() => {
    const activeContext = context.value
    if (!activeContext || router.currentRoute.value.path !== path) return
    if (restored && restored.context !== activeContext) return

    // Keep only the entry ID in browser history. The search text and results stay in memory.
    let id = restored ? previousId as string : undefined
    if (!id) {
      try {
        id = crypto.randomUUID()
        history.replaceState({ ...history.state, [stateKey]: id }, '')
      } catch {
        return
      }
    }

    savedViews.delete(id)
    savedViews.set(id, { path, context: activeContext, state })
    if (savedViews.size > maxSavedViews) {
      const oldest = savedViews.keys().next().value
      if (oldest) savedViews.delete(oldest)
    }

    watch(context, () => savedViews.clear(), { flush: 'sync' })
  })

  return state
}
