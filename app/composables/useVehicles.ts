import type { Tables, TablesInsert } from '~/types/database.types'

export type Vehicle = Tables<'vehicles'>

export interface VehicleWithClient extends Vehicle {
  client: Tables<'clients'>
}

export interface VehicleInput {
  make: string
  model: string | null
  year: number | null
  engine: string | null
  vin: string | null
  plate: string | null
  current_mileage: number | null
  notes: string | null
}

function normalize(input: VehicleInput): VehicleInput {
  return {
    make: input.make.trim(),
    model: input.model?.trim() || null,
    year: input.year ?? null,
    engine: input.engine?.trim() || null,
    vin: toUppercaseWithoutWhitespace(input.vin) || null,
    plate: toUppercaseWithoutWhitespace(input.plate) || null,
    current_mileage: input.current_mileage ?? null,
    notes: input.notes?.trim() || null
  }
}

export function useVehicles() {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()
  const { activeWorkshopId } = useWorkshops()

  async function listForReminderPicker(search: string, signal: AbortSignal) {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const query = supabase
      .from('vehicles')
      .select('id, make, model, plate, vin, current_mileage, client:clients(full_name)')
      .eq('workshop_id', activeWorkshopId.value)
      .order('make')
      .order('model')
      .order('id')
      .limit(30)
      .abortSignal(signal)

    for (const word of search.trim().split(/\s+/).filter(Boolean)) {
      const pattern = literalSearchPattern(word)
      query.or(`make.imatch.${pattern},model.imatch.${pattern},plate.imatch.${pattern},vin.imatch.${pattern}`)
    }

    const { data, error } = await query
    if (error) throw error
    return data ?? []
  }

  /** `maybeSingle` (not `single`) so a missing vehicle returns `null` instead of throwing — callers tell "not found" apart from a real fetch error. */
  async function getById(id: string): Promise<VehicleWithClient | null> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('vehicles')
      .select('*, client:clients(*)')
      .eq('workshop_id', activeWorkshopId.value)
      .eq('id', id)
      .maybeSingle()

    if (error) throw error
    return data as unknown as VehicleWithClient | null
  }

  /** workshop_id is set by the vehicles_set_workshop_id DB trigger, not by the app. */
  async function create(clientId: string, input: VehicleInput): Promise<Vehicle> {
    const { data, error } = await supabase
      .from('vehicles')
      .insert({
        ...normalize(input),
        client_id: clientId,
        created_by: user.value?.sub,
        workshop_id: undefined as unknown as string
      } satisfies TablesInsert<'vehicles'>)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function update(id: string, input: VehicleInput): Promise<Vehicle> {
    const { data, error } = await supabase
      .from('vehicles')
      .update(normalize(input))
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  /** The database records ownership changes along with the vehicle update. */
  async function reassignClient(id: string, clientId: string): Promise<Vehicle> {
    const workshopId = activeWorkshopId.value
    if (!workshopId) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('vehicles')
      .update({ client_id: clientId })
      .eq('workshop_id', workshopId)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function remove(id: string): Promise<void> {
    const { error } = await supabase.from('vehicles').delete().eq('id', id)
    if (error) throw error
  }

  /** Non-blocking duplicate check: returns matching vehicles, caller decides what to do with them. */
  async function findByVin(vin: string): Promise<Vehicle[]> {
    const normalized = toUppercaseWithoutWhitespace(vin)
    if (!normalized || !activeWorkshopId.value) return []

    const { data, error } = await supabase
      .from('vehicles')
      .select('*')
      .eq('workshop_id', activeWorkshopId.value)
      .eq('vin', normalized)

    if (error) throw error
    return data ?? []
  }

  return { listForReminderPicker, getById, create, update, reassignClient, remove, findByVin }
}
