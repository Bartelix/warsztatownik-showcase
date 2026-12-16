<script setup lang="ts">
import type { ReminderWithVehicle } from '~/composables/useReminders'
import type { VehicleWithClient } from '~/composables/useVehicles'

const props = defineProps<{
  vehicle: VehicleWithClient
}>()

const { listActiveByVehicle, activeWorkshopId } = useReminders()
const dateTarget = ref<ReminderWithVehicle | null>(null)
const isActiveWorkshop = computed(() => props.vehicle.workshop_id === activeWorkshopId.value)
const key = computed(() => `vehicle-reminders-${activeWorkshopId.value}-${props.vehicle.id}`)
const { data: reminders, status, error, refresh } = useLazyAsyncData(
  key,
  () => isActiveWorkshop.value ? listActiveByVehicle(props.vehicle.id) : Promise.resolve([])
)

defineExpose({ refresh })
</script>

<template>
  <section
    v-if="isActiveWorkshop && (status === 'pending' || error || reminders?.length)"
    class="mb-6"
  >
    <h2 class="mb-2 flex items-center gap-2 text-lg font-semibold">
      <UIcon
        name="i-lucide-bell"
        class="size-5"
      />
      Przypomnienia dla auta
    </h2>

    <p
      v-if="status === 'pending'"
      class="text-sm text-muted"
      role="status"
    >
      Wczytywanie przypomnień…
    </p>

    <template v-else-if="error">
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

    <ul
      v-else
      class="record-list"
    >
      <li
        v-for="reminder in reminders"
        :key="reminder.id"
        class="flex items-start justify-between gap-2 px-2.5 py-2"
      >
        <div class="min-w-0 wrap-anywhere">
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
        </div>
        <UButton
          size="sm"
          color="neutral"
          variant="subtle"
          class="min-h-11 shrink-0"
          @click="dateTarget = { ...reminder, vehicle }"
        >
          {{ reminder.due_date ? 'Zmień datę' : 'Dodaj datę' }}
        </UButton>
      </li>
    </ul>
  </section>

  <ReminderDateModal v-model="dateTarget" />
</template>
