<script setup lang="ts">
import type { ReminderWithVehicle } from '~/composables/useReminders'
import type { ReminderStatus } from '~/utils/labels'

definePageMeta({ layout: 'default' })

const { listActivePage, updateStatus, remove, activeWorkshopId } = useReminders()
const { scheduleDelete } = useUndoableDelete()
const nuxtApp = useNuxtApp()
const pageSize = 20
const page = ref(1)

watch(activeWorkshopId, () => {
  page.value = 1
}, { flush: 'sync' })

const { data: reminders, status, error } = await useAsyncData(
  'reminders-active',
  (_, { signal }) => listActivePage(page.value, pageSize, signal),
  { watch: [activeWorkshopId, page] }
)

watch(reminders, (result) => {
  if (result && (page.value - 1) * pageSize >= result.total) page.value = 1
})

/** Hides a reminder the moment its delete is confirmed, without waiting for the undo window to pass. */
const pendingDeleteIds = ref(new Set<string>())
const visibleReminders = computed(() => reminders.value?.items.filter(reminder => !pendingDeleteIds.value.has(reminder.id)))

type InactiveReminderStatus = Exclude<ReminderStatus, 'aktywne'>

const statusTarget = ref<{ reminder: ReminderWithVehicle, status: InactiveReminderStatus } | null>(null)
const statusOpen = ref(false)
const statusSaving = ref(false)
const statusError = ref('')
const dateTarget = ref<ReminderWithVehicle | null>(null)

function openStatusConfirmation(reminder: ReminderWithVehicle, status: InactiveReminderStatus) {
  statusTarget.value = { reminder, status }
  statusError.value = ''
  statusOpen.value = true
}

async function onStatusChange() {
  const target = statusTarget.value
  if (!target || statusSaving.value) return

  statusError.value = ''
  statusSaving.value = true
  try {
    await updateStatus(target.reminder, target.status)
    statusOpen.value = false
  } catch {
    statusError.value = 'Nie udało się zaktualizować przypomnienia. Spróbuj ponownie.'
    return
  } finally {
    statusSaving.value = false
  }

  await refreshNuxtData([
    'reminders-active',
    'dashboard-due-reminders',
    `vehicle-reminders-${target.reminder.workshop_id}-${target.reminder.vehicle_id}`
  ])
}

function vehicleLabel(reminder: ReminderWithVehicle): string {
  return `${reminder.vehicle.make} ${reminder.vehicle.model ?? ''}`.trim()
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
  if (!target || target.workshop_id !== activeWorkshopId.value) return
  const { id, workshop_id: workshopId, vehicle_id: vehicleId } = target

  deleteOpen.value = false
  pendingDeleteIds.value.add(id)

  scheduleDelete({
    message: 'Przypomnienie zostanie usunięte.',
    onCommit: async () => {
      await remove(id)
      await nuxtApp.runWithContext(() => refreshNuxtData([
        'reminders-active',
        'dashboard-due-reminders',
        `vehicle-reminders-${workshopId}-${vehicleId}`
      ]))
      pendingDeleteIds.value.delete(id)
    },
    onCancel: () => pendingDeleteIds.value.delete(id)
  })
}
</script>

<template>
  <UContainer class="py-6">
    <h1 class="mb-4 text-2xl font-bold">
      Przypomnienia
    </h1>

    <div
      v-if="status === 'pending'"
      class="py-12 text-center text-muted"
    >
      Wczytywanie…
    </div>

    <LoadErrorAlert
      v-else-if="error"
      action="wczytać przypomnień"
    />

    <UAlert
      v-else-if="!reminders?.items.length"
      icon="i-lucide-bell-off"
      title="Brak aktywnych przypomnień."
    />

    <p
      v-else-if="!visibleReminders?.length"
      class="py-4 text-muted"
    >
      Usuwanie przypomnień…
    </p>

    <ul
      v-else
      class="record-list"
    >
      <li
        v-for="reminder in visibleReminders"
        :key="reminder.id"
        class="flex items-start justify-between gap-2 p-2.5"
      >
        <div class="min-w-0 flex-1 wrap-anywhere">
          <p
            class="font-medium"
            :class="{ 'text-error': isReminderDue(reminder, reminder.vehicle.current_mileage) }"
          >
            {{ reminderDueSummary(reminder) }}
          </p>
          <p class="mt-0.5">
            {{ reminder.reminder_type }}
          </p>
          <div class="mt-0.5 text-sm text-muted">
            <NuxtLink
              :to="`/auta/${reminder.vehicle.id}`"
              class="block text-primary sm:inline"
            >
              {{ vehicleLabel(reminder) }}
              <UIcon
                name="i-lucide-square-arrow-out-up-right"
                class="inline-block size-3.5 align-middle"
                aria-hidden="true"
              />
            </NuxtLink>
            <span class="hidden sm:inline"> · </span>
            <NuxtLink
              :to="`/klienci/${reminder.vehicle.client.id}`"
              class="block sm:inline"
            >
              {{ reminder.vehicle.client.full_name }}
              <UIcon
                name="i-lucide-square-arrow-out-up-right"
                class="inline-block size-3.5 align-middle"
                aria-hidden="true"
              />
            </NuxtLink>
          </div>
          <p
            v-if="reminder.note"
            class="mt-0.5 text-sm text-muted"
          >
            {{ reminder.note }}
          </p>
        </div>

        <div
          class="flex shrink-0 gap-1.5 sm:gap-2"
          role="group"
          aria-label="Akcje przypomnienia"
        >
          <UButton
            :icon="reminder.due_date ? 'i-lucide-calendar-days' : 'i-lucide-calendar-plus'"
            :aria-label="reminder.due_date ? 'Zmień datę' : 'Dodaj datę'"
            :title="reminder.due_date ? 'Zmień datę' : 'Dodaj datę'"
            color="neutral"
            variant="subtle"
            class="size-11 justify-center"
            @click="dateTarget = reminder"
          />
          <UButton
            icon="i-lucide-check"
            aria-label="Oznacz jako zrealizowane"
            title="Oznacz jako zrealizowane"
            color="success"
            variant="subtle"
            class="size-11 justify-center"
            @click="openStatusConfirmation(reminder, 'zrealizowane')"
          />
          <UButton
            icon="i-lucide-ban"
            aria-label="Anuluj przypomnienie"
            title="Anuluj przypomnienie"
            color="neutral"
            variant="subtle"
            class="size-11 justify-center"
            @click="openStatusConfirmation(reminder, 'anulowane')"
          />
          <UButton
            icon="i-lucide-trash-2"
            aria-label="Usuń przypomnienie"
            title="Usuń przypomnienie"
            color="error"
            variant="subtle"
            class="size-11 justify-center"
            @click="openDelete(reminder)"
          />
        </div>
      </li>
    </ul>

    <ListPagination
      v-if="status === 'success' && reminders"
      v-model="page"
      :page-size="pageSize"
      :total="reminders.total"
    />

    <UModal
      v-model:open="statusOpen"
      :title="statusTarget?.status === 'zrealizowane' ? 'Oznaczyć przypomnienie jako zrealizowane?' : 'Anulować przypomnienie?'"
      :description="statusTarget ? `${statusTarget.reminder.reminder_type} · ${vehicleLabel(statusTarget.reminder)}` : undefined"
      :dismissible="!statusSaving"
      :close="!statusSaving"
    >
      <template #body>
        <p class="text-muted">
          Przypomnienie zniknie z listy aktywnych i z pulpitu.
        </p>
        <UAlert
          v-if="statusError"
          class="mt-4"
          color="error"
          icon="i-lucide-triangle-alert"
          :title="statusError"
        />
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            class="min-h-11"
            :disabled="statusSaving"
            @click="statusOpen = false"
          >
            Wróć
          </UButton>
          <UButton
            :color="statusTarget?.status === 'zrealizowane' ? 'success' : 'error'"
            class="min-h-11"
            :loading="statusSaving"
            @click="onStatusChange"
          >
            {{ statusTarget?.status === 'zrealizowane' ? 'Oznacz jako zrealizowane' : 'Anuluj przypomnienie' }}
          </UButton>
        </div>
      </template>
    </UModal>

    <ReminderDateModal v-model="dateTarget" />

    <ConfirmDeleteModal
      v-model:open="deleteOpen"
      title="Usunąć przypomnienie?"
      @confirm="onDelete"
    />
  </UContainer>
</template>
