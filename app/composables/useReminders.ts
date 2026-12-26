import type { Tables } from '~/types/database.types'
import type { VehicleWithClient } from '~/composables/useVehicles'
import type { ReminderStatus } from '~/utils/labels'

export type Reminder = Tables<'service_reminders'>

export interface ReminderWithVehicle extends Reminder {
  vehicle: VehicleWithClient | null
}

export interface ReminderInput {
  reminder_type: string
  due_date: string | null
  due_mileage: number | null
  note: string | null
}

function normalize(input: ReminderInput): ReminderInput {
  return {
    reminder_type: input.reminder_type.trim(),
    due_date: input.due_date || null,
    due_mileage: input.due_mileage ?? null,
    note: input.note?.trim() || null
  }
}

export function getReminderChanges(before: ReminderInput, input: ReminderInput): Partial<ReminderInput> {
  const previous = normalize(before)
  const next = normalize(input)
  const changes: Partial<ReminderInput> = {}
  if (next.reminder_type !== previous.reminder_type) changes.reminder_type = next.reminder_type
  if (next.due_date !== previous.due_date) changes.due_date = next.due_date
  if (next.due_mileage !== previous.due_mileage) changes.due_mileage = next.due_mileage
  if (next.note !== previous.note) changes.note = next.note
  return changes
}

export function useReminders() {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()
  const { activeWorkshopId } = useWorkshops()

  function activeQuery(count?: 'exact') {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    return supabase
      .from('service_reminders')
      .select('*, vehicle:vehicles(*, client:clients(*))', { count })
      .eq('workshop_id', activeWorkshopId.value)
      .eq('status', 'aktywne')
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('due_mileage', { ascending: true, nullsFirst: false })
  }

  async function listActivePage(
    page: number,
    pageSize: number,
    filters: { search: string, dateFrom: string, dateTo: string },
    signal: AbortSignal
  ) {
    const query = activeQuery('exact')
    if (filters.search) {
      const pattern = literalSearchPattern(filters.search)
      query.or(`reminder_type.imatch.${pattern},note.imatch.${pattern}`)
    }
    if (filters.dateFrom) query.gte('due_date', filters.dateFrom)
    if (filters.dateTo) query.lte('due_date', filters.dateTo)

    const offset = (page - 1) * pageSize
    const { data, error, count } = await query
      .order('id')
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal)

    if (page > 1 && error?.code === 'PGRST103') return { items: [], total: 0 }
    if (error) throw error
    return { items: (data ?? []) as unknown as ReminderWithVehicle[], total: count ?? 0 }
  }

  /** Dashboard "Do przypomnienia": only reminders that are actually due right now. */
  async function listDue(): Promise<ReminderWithVehicle[]> {
    const { data, error } = await activeQuery()
    if (error) throw error
    const active = (data ?? []) as unknown as ReminderWithVehicle[]
    return active.filter(reminder => isReminderDue(reminder, reminder.vehicle?.current_mileage))
  }

  async function listActiveByVehicle(vehicleId: string): Promise<Reminder[]> {
    if (!activeWorkshopId.value) return []

    const { data, error } = await supabase
      .from('service_reminders')
      .select('*')
      .eq('workshop_id', activeWorkshopId.value)
      .eq('vehicle_id', vehicleId)
      .eq('status', 'aktywne')
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('due_mileage', { ascending: true, nullsFirst: false })

    if (error) throw error
    return data ?? []
  }

  async function create(vehicleId: string | null, input: ReminderInput): Promise<Reminder> {
    const workshopId = activeWorkshopId.value
    if (!workshopId) throw new Error('Brak aktywnego warsztatu')

    const { data, error } = await supabase
      .from('service_reminders')
      .insert({
        ...normalize(input),
        vehicle_id: vehicleId,
        created_by: user.value?.sub,
        workshop_id: workshopId
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function updateReminder(reminder: Pick<Reminder, 'id' | 'workshop_id'> & ReminderInput, input: ReminderInput): Promise<void> {
    if (reminder.workshop_id !== activeWorkshopId.value) throw new Error('Zmieniono aktywny warsztat')

    const changes = getReminderChanges(reminder, input)
    if (!Object.keys(changes).length) return

    const { error } = await supabase
      .from('service_reminders')
      .update(changes)
      .eq('workshop_id', reminder.workshop_id)
      .eq('id', reminder.id)
      .eq('status', 'aktywne')
      .select('id')
      .single()

    if (error) throw error
  }

  async function updateStatus(reminder: Pick<Reminder, 'id' | 'workshop_id' | 'status'>, status: ReminderStatus): Promise<Reminder> {
    if (reminder.workshop_id !== activeWorkshopId.value) throw new Error('Zmieniono aktywny warsztat')

    const { data, error } = await supabase
      .from('service_reminders')
      .update({ status, completed_at: status === 'aktywne' ? null : new Date().toISOString() })
      .eq('workshop_id', reminder.workshop_id)
      .eq('id', reminder.id)
      .eq('status', reminder.status)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function remove(reminder: Pick<Reminder, 'id' | 'workshop_id'>): Promise<void> {
    const { error } = await supabase
      .from('service_reminders')
      .delete()
      .eq('workshop_id', reminder.workshop_id)
      .eq('id', reminder.id)
    if (error) throw error
  }

  /** Used to warn before a vehicle delete cascades into its reminders. */
  async function countByVehicle(vehicleId: string): Promise<number> {
    if (!activeWorkshopId.value) throw new Error('Brak aktywnego warsztatu')

    const { count, error } = await supabase
      .from('service_reminders')
      .select('id', { count: 'exact', head: true })
      .eq('workshop_id', activeWorkshopId.value)
      .eq('vehicle_id', vehicleId)

    if (error) throw error
    return count ?? 0
  }

  return { listActivePage, listDue, listActiveByVehicle, create, updateReminder, updateStatus, remove, countByVehicle, activeWorkshopId }
}
