/** Quote a regex embedded in a PostgREST `.or()` filter. */
function quoteRegex(value: string): string {
  return `"${value.replace(/["\\]/g, '\\$&')}"`
}

export function literalSearchPattern(value: string): string {
  return quoteRegex(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
}

export function phoneSearchPattern(value: string): string {
  const digits = value.replace(/\D/g, '')
  return digits && /^[\d\s+().-]+$/.test(value)
    ? quoteRegex(digits.split('').join('[[:space:]().-]*'))
    : literalSearchPattern(value)
}
