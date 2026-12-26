<script setup lang="ts">
import type { ReminderWithVehicle } from '~/composables/useReminders'
import type { ReminderStatus } from '~/utils/labels'

const props = defineProps<{
  reminders: ReminderWithVehicle[]
  showPhone?: boolean
  standaloneTo?: string
}>()

const { updateStatus, remove, activeWorkshopId } = useReminders()
const { scheduleDelete } = useUndoableDelete()
const { scheduleAction } = useUndoableAction()
const nuxtApp = useNuxtApp()

const pendingRemovalIds = useState('pending-reminder-removals', () => new Set<string>())
const visibleReminders = computed(() => props.reminders.filter(reminder => !pendingRemovalIds.value.has(reminder.id)))

type InactiveReminderStatus = Exclude<ReminderStatus, 'aktywne'>

const statusTarget = ref<{ reminder: ReminderWithVehicle, status: InactiveReminderStatus } | null>(null)
const statusOpen = ref(false)
const editTarget = ref<ReminderWithVehicle | null>(null)

function openStatusConfirmation(reminder: ReminderWithVehicle, status: InactiveReminderStatus) {
  statusTarget.value = { reminder, status }
  statusOpen.value = true
}

function onStatusChange() {
  const target = statusTarget.value
  if (!target || !statusOpen.value) return
  const { reminder, status } = target
  const { id } = reminder
  if (reminder.workshop_id !== activeWorkshopId.value || pendingRemovalIds.value.has(id)) return

  statusOpen.value = false
  pendingRemovalIds.value.add(id)

  const notification = status === 'zrealizowane'
    ? {
        message: 'Przypomnienie zostanie oznaczone jako zrealizowane.',
        icon: 'i-lucide-check',
        errorMessage: 'Nie udało się oznaczyć przypomnienia jako zrealizowane. Spróbuj ponownie.'
      }
    : {
        message: 'Przypomnienie zostanie anulowane.',
        icon: 'i-lucide-ban',
        errorMessage: 'Nie udało się anulować przypomnienia. Spróbuj ponownie.'
      }

  scheduleAction({
    ...notification,
    onCommit: async () => {
      await updateStatus(reminder, status)
      await refreshReminderLists(reminder)
      pendingRemovalIds.value.delete(id)
    },
    onCancel: () => pendingRemovalIds.value.delete(id)
  })
}

function refreshReminderLists({ workshop_id, vehicle_id }: ReminderWithVehicle) {
  return nuxtApp.runWithContext(() => refreshNuxtData([
    'reminders-active',
    'dashboard-due-reminders',
    `vehicle-reminders-${workshop_id}-${vehicle_id}`
  ]))
}

function reminderLabel({ reminder_type, vehicle }: ReminderWithVehicle): string {
  if (!vehicle) return reminder_type
  const vehicleName = [vehicle.make, vehicle.model].filter(Boolean).join(' ')
  return `${reminder_type} · ${vehicleName}`
}

const deleteTarget = ref<ReminderWithVehicle | null>(null)
const deleteOpen = ref(false)

watch(activeWorkshopId, () => {
  statusOpen.value = false
  deleteOpen.value = false
  deleteTarget.value = null
})

function openDelete(reminder: ReminderWithVehicle) {
  deleteTarget.value = reminder
  deleteOpen.value = true
}

function onDelete() {
  const target = deleteTarget.value
  if (!target || target.workshop_id !== activeWorkshopId.value || pendingRemovalIds.value.has(target.id)) return
  const { id } = target

  deleteOpen.value = false
  pendingRemovalIds.value.add(id)

  scheduleDelete({
    message: 'Przypomnienie zostanie usunięte.',
    onCommit: async () => {
      await remove(target)
      await refreshReminderLists(target)
      pendingRemovalIds.value.delete(id)
    },
    onCancel: () => pendingRemovalIds.value.delete(id)
  })
}
</script>

<template>
  <p
    v-if="!visibleReminders.length"
    class="py-4 text-muted"
  >
    Aktualizowanie listy przypomnień…
  </p>

  <ul
    v-else
    class="record-list"
  >
    <ReminderListRow
      v-for="reminder in visibleReminders"
      :key="reminder.id"
      :reminder="reminder"
      :show-phone="showPhone"
      :standalone-to="standaloneTo"
      @edit="editTarget = reminder"
      @complete="openStatusConfirmation(reminder, 'zrealizowane')"
      @cancel="openStatusConfirmation(reminder, 'anulowane')"
      @delete="openDelete(reminder)"
    >
      <template
        v-if="$slots.default"
        #default
      >
        <slot :reminder="reminder" />
      </template>
    </ReminderListRow>
  </ul>

  <UModal
    v-model:open="statusOpen"
    :title="statusTarget?.status === 'zrealizowane' ? 'Oznaczyć przypomnienie jako zrealizowane?' : 'Anulować przypomnienie?'"
    :description="statusTarget ? reminderLabel(statusTarget.reminder) : undefined"
  >
    <template #body>
      <p class="text-muted">
        Przypomnienie zniknie z listy aktywnych i z pulpitu.
      </p>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          class="min-h-11"
          @click="statusOpen = false"
        >
          Wróć
        </UButton>
        <UButton
          :color="statusTarget?.status === 'zrealizowane' ? 'success' : 'error'"
          class="min-h-11"
          @click="onStatusChange"
        >
          {{ statusTarget?.status === 'zrealizowane' ? 'Oznacz jako zrealizowane' : 'Anuluj przypomnienie' }}
        </UButton>
      </div>
    </template>
  </UModal>

  <ReminderEditModal v-model="editTarget" />

  <ConfirmDeleteModal
    v-model:open="deleteOpen"
    title="Usunąć przypomnienie?"
    @confirm="onDelete"
  />
</template>
