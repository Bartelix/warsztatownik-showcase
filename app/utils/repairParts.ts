import type { RepairPartInput } from '~/composables/useRepairs'

export function normalizePart(input: RepairPartInput): RepairPartInput {
  return {
    name: input.name.trim(),
    catalog_number: input.catalog_number?.trim() || null,
    supplier: input.supplier?.trim() || null,
    comment: input.comment?.trim() || null
  }
}
