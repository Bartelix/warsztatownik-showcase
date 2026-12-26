import type { Tables, TablesInsert } from '~/types/database.types'
import type { VehicleWithClient } from '~/composables/useVehicles'
import type { RepairStatus } from '~/utils/labels'
import { normalizePart } from '~/utils/repairParts'

export type Repair = Tables<'repairs'>
export type RepairPart = Tables<'repair_parts'>

export interface RepairWithParts extends Repair {
  parts: RepairPart[]
}

export interface RepairDetails extends RepairWithParts {
  vehicle: VehicleWithClient
  authorName: string | null
}

export interface DashboardRepair extends RepairWithParts {
  vehicle: VehicleWithClient
}

interface DashboardRepairQuery {
  page: number
  pageSize: number
  status: RepairStatus | null
  dateFrom: string
  dateTo: string
  search: string
}

export interface RepairInput {
  repair_date: string
  description: string
  mileage: number | null
  status: RepairStatus
}

export interface RepairPartInput {
  name: string
  catalog_number: string | null
  supplier: string | null
  comment: string | null
}

function normalize(input: RepairInput): RepairInput {
  return {
    repair_date: input.repair_date,
    description: input.description.trim(),
    mileage: input.mileage ?? null,
    status: input.status
  }
}

function timestampInMicroseconds(timestamp: string): number {
  const fraction = timestamp.match(/\.(\d{1,6})/)?.[1]
  if (!fraction) return Date.parse(timestamp) * 1000

  const microseconds = fraction.padEnd(6, '0')
  const milliseconds = Date.parse(timestamp.replace(`.${fraction}`, `.${microseconds.slice(0, 3)}`))
  return milliseconds * 1000 + Number(microseconds.slice(3))
}

export function useRepairs() {
  const supabase = useSupabaseClient()
  const { activeWorkshopId } = useWorkshops()

  async function getVehicleHistory(vehicleId: string) {
    const workshopId = activeWorkshopId.value
    if (!workshopId) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('vehicles')
      .select('client_id, repairs(*, parts:repair_parts(*)), changes:vehicle_client_changes(id, changed_at, previous_client_name, client:clients(id, full_name))')
      .eq('workshop_id', workshopId)
      .eq('id', vehicleId)
      .eq('repairs.workshop_id', workshopId)
      .eq('changes.workshop_id', workshopId)
      .order('repair_date', { referencedTable: 'repairs', ascending: false })
      .order('created_at', { referencedTable: 'repairs', ascending: false })
      .order('id', { referencedTable: 'repairs' })
      .order('created_at', { referencedTable: 'repairs.parts', ascending: true })
      .order('changed_at', { referencedTable: 'changes' })
      .order('id', { referencedTable: 'changes' })
      .maybeSingle()

    if (error) throw error

    const repairs = data?.repairs ?? []
    const changes = data?.changes.map(change => ({
      ...change,
      timestamp: timestampInMicroseconds(change.changed_at)
    })) ?? []
    const groups: { changeId: string | null, label: string | null, clientId: string | null, repairs: RepairWithParts[] }[] = []

    for (const repair of repairs) {
      // The first reassignment after this repair records the client who had the vehicle then.
      const enteredAt = timestampInMicroseconds(repair.created_at)
      const change = changes.find(change => change.timestamp > enteredAt)
      const changeId = change?.id ?? null
      const previousGroup = groups.at(-1)

      if (previousGroup?.changeId === changeId) {
        previousGroup.repairs.push(repair)
      } else {
        const clientId = change?.client?.id ?? null
        const label = change && clientId !== data?.client_id
          ? change.client?.full_name ?? change.previous_client_name ?? 'Klient nieustalony'
          : null
        groups.push({ changeId, label, clientId, repairs: [repair] })
      }
    }

    return { groups, repairCount: repairs.length }
  }

  async function listForDashboard({ page, pageSize, status, dateFrom, dateTo, search }: DashboardRepairQuery, signal: AbortSignal) {
    const workshopId = activeWorkshopId.value
    if (!workshopId) throw new Error('Brak aktywnego warsztatu')

    const pattern = literalSearchPattern(search)
    const identifierPattern = literalSearchPattern(toUppercaseWithoutWhitespace(search))
    const phonePattern = phoneSearchPattern(search)

    const queryGroup = (statuses: RepairStatus[], countOnly = false) => {
      const columns = countOnly ? 'id' : '*, parts:repair_parts(*), vehicle:vehicles(*, client:clients(*))'
      // The search embeds filter repairs without removing displayed vehicle or part data.
      const selection = search ? `${columns}, vehicle_match:vehicles(client_match:clients()), part_match:repair_parts()` : columns
      const query = supabase
        .from('repairs')
        .select(selection, { count: 'exact', head: countOnly })
        .eq('workshop_id', workshopId)
        .in('status', statuses)
        .abortSignal(signal)

      if (dateFrom) query.gte('repair_date', dateFrom)
      if (dateTo) query.lte('repair_date', dateTo)
      if (search) {
        query
          .or(`description.imatch.${pattern},vehicle_match.not.is.null,part_match.not.is.null`)
          .or([
            `make.imatch.${pattern}`,
            `model.imatch.${pattern}`,
            `plate.imatch.${identifierPattern}`,
            `vin.imatch.${identifierPattern}`,
            'client_match.not.is.null'
          ].join(','), { referencedTable: 'vehicle_match' })
          .or(`full_name.imatch.${pattern},phone.imatch.${phonePattern}`, { referencedTable: 'vehicle_match.client_match' })
          .or([
            `name.imatch.${pattern}`,
            `catalog_number.imatch.${pattern}`,
            `supplier.imatch.${pattern}`,
            `comment.imatch.${pattern}`
          ].join(','), { referencedTable: 'part_match' })
      }
      return query
    }

    async function countGroup(statuses: RepairStatus[]) {
      const { count, error } = await queryGroup(statuses, true)
      if (error) throw error
      return count ?? 0
    }

    async function loadGroup(statuses: RepairStatus[], offset: number, limit: number) {
      if (!limit) return { items: [], total: await countGroup(statuses) }

      const { data, count, error } = await queryGroup(statuses)
        .order('repair_date', { ascending: false })
        .order('id')
        .order('created_at', { referencedTable: 'repair_parts', ascending: true })
        .range(offset, offset + limit - 1)

      if (offset > 0 && error?.code === 'PGRST103') return { items: [], total: await countGroup(statuses) }
      if (error) throw error
      return { items: (data ?? []) as unknown as DashboardRepair[], total: count ?? 0 }
    }

    const offset = (page - 1) * pageSize
    if (status) return loadGroup([status], offset, pageSize)

    // Keep open repairs together above completed repairs, including pages that span both groups.
    const open = await loadGroup(['w_trakcie', 'czeka_na_czesci'], offset, pageSize)
    const done = await loadGroup(['zrobione', 'rozliczone'], Math.max(0, offset - open.total), pageSize - open.items.length)
    const openIds = new Set(open.items.map(repair => repair.id))

    return {
      items: [...open.items, ...done.items.filter(repair => !openIds.has(repair.id))],
      total: open.total + done.total
    }
  }

  /** `maybeSingle` (not `single`) so a missing repair returns `null` instead of throwing — callers tell "not found" apart from a real fetch error. */
  async function getById(id: string): Promise<RepairDetails | null> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('repairs')
      .select('*, parts:repair_parts(*), vehicle:vehicles(*, client:clients(*))')
      .eq('workshop_id', activeWorkshopId.value)
      .eq('id', id)
      .order('created_at', { referencedTable: 'repair_parts', ascending: true })
      .maybeSingle()

    if (error) throw error
    if (!data) return null

    const authorName = await getAuthorName(data.created_by)

    return { ...data, authorName } as RepairDetails
  }

  /** created_by references auth.users, not public.profiles — no FK for PostgREST to embed, so a second query. */
  async function getAuthorName(profileId: string | null): Promise<string | null> {
    if (!profileId) return null

    const { data, error } = await supabase
      .from('profiles')
      .select('display_name')
      .eq('id', profileId)
      .single()

    if (error) throw error
    return data.display_name
  }

  async function create(id: string, vehicleId: string, input: RepairInput, parts: RepairPartInput[]): Promise<void> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const repair = normalize(input)
    const { error } = await supabase.rpc('create_repair_with_parts', {
      p_repair_id: id,
      p_vehicle_id: vehicleId,
      p_workshop_id: activeWorkshopId.value,
      p_repair_date: repair.repair_date,
      p_description: repair.description,
      p_mileage: repair.mileage ?? undefined,
      p_status: repair.status,
      p_parts: parts.map(part => ({ ...normalizePart(part) }))
    })

    if (error) throw error
  }

  async function update(id: string, input: RepairInput): Promise<Repair> {
    const { data, error } = await supabase
      .from('repairs')
      .update(normalize(input))
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function updateStatus(id: string, status: RepairStatus): Promise<Repair> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('repairs')
      .update({ status })
      .eq('workshop_id', activeWorkshopId.value)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function remove(id: string): Promise<void> {
    const { error } = await supabase.from('repairs').delete().eq('id', id)
    if (error) throw error
  }

  /** workshop_id is set by the repair_parts_set_workshop_id DB trigger, derived from repair_id. */
  async function addPart(repairId: string, input: RepairPartInput): Promise<RepairPart> {
    const { data, error } = await supabase
      .from('repair_parts')
      .insert({
        ...normalizePart(input),
        repair_id: repairId,
        workshop_id: undefined as unknown as string
      } satisfies TablesInsert<'repair_parts'>)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function updatePart(id: string, input: RepairPartInput): Promise<RepairPart> {
    const { data, error } = await supabase
      .from('repair_parts')
      .update(normalizePart(input))
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function removePart(id: string): Promise<void> {
    const { error } = await supabase.from('repair_parts').delete().eq('id', id)
    if (error) throw error
  }

  /** Supplier suggestions: distinct values from this workshop's own past entries, no separate wholesaler screen. */
  async function listSuppliers(): Promise<string[]> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('repair_parts')
      .select('supplier')
      .eq('workshop_id', activeWorkshopId.value)
      .not('supplier', 'is', null)

    if (error) throw error
    return [...new Set(data.map(row => row.supplier as string))].sort((a, b) => a.localeCompare(b, 'pl'))
  }

  return { getVehicleHistory, listForDashboard, getById, create, update, updateStatus, remove, addPart, updatePart, removePart, listSuppliers, activeWorkshopId }
}
