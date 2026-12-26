export function hasFormChanges<T extends Record<string, string | number | null | undefined>>(state: T, initialState: T) {
  for (const key in initialState) {
    if ((state[key] ?? '') !== (initialState[key] ?? '')) return true
  }

  return false
}
