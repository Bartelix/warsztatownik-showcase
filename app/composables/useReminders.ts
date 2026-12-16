import type { Tables, TablesInsert } from '~/types/database.types'
import type { VehicleWithClient } from '~/composables/useVehicles'
import type { ReminderStatus } from '~/utils/labels'

export type Reminder = Tables<'service_reminders'>

export interface ReminderWithVehicle extends Reminder {
  vehicle: VehicleWithClient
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

  async function listActivePage(page: number, pageSize: number, signal: AbortSignal) {
    const offset = (page - 1) * pageSize
    const { data, error, count } = await activeQuery('exact')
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
    return active.filter(reminder => isReminderDue(reminder, reminder.vehicle.current_mileage))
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

  /** workshop_id is set by the service_reminders_set_workshop_id DB trigger, not by the app. */
  async function create(vehicleId: string, input: ReminderInput): Promise<Reminder> {
    const { data, error } = await supabase
      .from('service_reminders')
      .insert({
        ...normalize(input),
        vehicle_id: vehicleId,
        created_by: user.value?.sub,
        workshop_id: undefined as unknown as string
      } satisfies TablesInsert<'service_reminders'>)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function updateDueDate(reminder: Pick<Reminder, 'id' | 'workshop_id'>, dueDate: string): Promise<void> {
    if (reminder.workshop_id !== activeWorkshopId.value) throw new Error('Zmieniono aktywny warsztat')

    const { error } = await supabase
      .from('service_reminders')
      .update({ due_date: dueDate })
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

  async function remove(id: string): Promise<void> {
    const { error } = await supabase.from('service_reminders').delete().eq('id', id)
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

  return { listActivePage, listDue, listActiveByVehicle, create, updateDueDate, updateStatus, remove, countByVehicle, activeWorkshopId }
}
