<script setup lang="ts">
import type { VehicleWithClient } from '~/composables/useVehicles'

const props = defineProps<{
  vehicle: VehicleWithClient
}>()

const { listActiveByVehicle, activeWorkshopId } = useReminders()
const isActiveWorkshop = computed(() => props.vehicle.workshop_id === activeWorkshopId.value)
const key = computed(() => `vehicle-reminders-${activeWorkshopId.value}-${props.vehicle.id}`)
const { data: reminders, status, error, refresh } = useLazyAsyncData(
  key,
  () => isActiveWorkshop.value ? listActiveByVehicle(props.vehicle.id) : Promise.resolve([])
)
const pending = computed(() => status.value === 'pending')
const vehicleReminders = computed(() => reminders.value?.filter(reminder => (
  reminder.vehicle_id === props.vehicle.id && reminder.workshop_id === activeWorkshopId.value
)))

const { search, dateFrom, dateTo } = toRefs(useHistoryViewState({
  search: '',
  dateFrom: '',
  dateTo: ''
}, activeWorkshopId))
const dateRangeInvalid = computed(() => isReminderDateRangeInvalid(dateFrom.value, dateTo.value))
const showFilters = computed(() => (vehicleReminders.value?.length ?? 0) >= 5)

watch([key, showFilters], ([vehicleKey, hasEnoughReminders], [previousKey]) => {
  if (vehicleKey !== previousKey || !hasEnoughReminders) {
    search.value = ''
    dateFrom.value = ''
    dateTo.value = ''
  }
})

const filteredReminders = computed(() => {
  const active = vehicleReminders.value ?? []
  if (!showFilters.value) return active

  const query = search.value.trim().toLowerCase()
  const from = dateFrom.value
  const to = dateTo.value
  return active.filter((reminder) => {
    if (from && (!reminder.due_date || reminder.due_date < from)) return false
    if (to && (!reminder.due_date || reminder.due_date > to)) return false

    return !query || reminder.reminder_type.toLowerCase().includes(query) || reminder.note?.toLowerCase().includes(query)
  })
})

const remindersWithVehicle = computed(() => filteredReminders.value.map(reminder => ({
  ...reminder,
  vehicle: props.vehicle
})))

defineExpose({ refresh })
</script>

<template>
  <section
    v-if="isActiveWorkshop && (pending || error || vehicleReminders?.length)"
    class="mb-6"
  >
    <h2 class="mb-2 flex items-center gap-2 text-lg font-semibold">
      <UIcon
        name="i-lucide-bell"
        class="size-5"
      />
      Przypomnienia dla auta
    </h2>

    <ReminderFilters
      v-if="showFilters"
      v-model:search="search"
      v-model:date-from="dateFrom"
      v-model:date-to="dateTo"
    />

    <SearchResultsRegion
      v-if="!showFilters || !dateRangeInvalid"
      :busy="pending"
      :pending="pending"
      :previous-row-count="vehicleReminders && filteredReminders.length"
      loader-label="Pobieranie przypomnień"
    >
      <template v-if="!pending && error">
        <LoadErrorAlert action="wczytać przypomnień" />
        <UButton
          class="mt-2"
          color="neutral"
          variant="subtle"
          @click="refresh()"
        >
          Spróbuj ponownie
        </UButton>
      </template>

      <UAlert
        v-else-if="!pending && showFilters && !remindersWithVehicle.length"
        icon="i-lucide-bell-off"
        title="Brak przypomnień pasujących do filtrów."
      />

      <ReminderList
        v-else-if="remindersWithVehicle.length"
        :reminders="remindersWithVehicle"
      >
        <template #default="{ reminder }">
          <p class="font-medium">
            {{ reminder.reminder_type }}
          </p>
          <p
            class="text-sm"
            :class="isReminderDue(reminder, vehicle.current_mileage) ? 'font-medium text-error' : 'text-muted'"
          >
            {{ reminderDueSummary(reminder) }}
          </p>
          <p
            v-if="reminder.note"
            class="mt-1 whitespace-pre-line text-sm text-muted"
          >
            {{ reminder.note }}
          </p>
        </template>
      </ReminderList>
    </SearchResultsRegion>
  </section>
</template>
