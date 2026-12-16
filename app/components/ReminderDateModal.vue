<script setup lang="ts">
import type { ReminderWithVehicle } from '~/composables/useReminders'

const reminder = defineModel<ReminderWithVehicle | null>({ required: true })
const { updateDueDate, activeWorkshopId } = useReminders()
const dueDate = ref('')
const saving = ref(false)
const saveError = ref('')

const open = computed({
  get: () => reminder.value !== null,
  set: (value) => {
    if (!value) reminder.value = null
  }
})

watch(reminder, (target) => {
  if (!target) return
  dueDate.value = target.due_date ?? ''
  saveError.value = ''
})

watch(activeWorkshopId, () => {
  reminder.value = null
})

async function save() {
  const target = reminder.value
  if (!target || !dueDate.value || dueDate.value === target.due_date || saving.value) return

  saving.value = true
  saveError.value = ''
  try {
    await updateDueDate(target, dueDate.value)
  } catch {
    if (reminder.value === target) {
      saveError.value = 'Nie udało się zapisać daty przypomnienia. Spróbuj ponownie.'
    }
    return
  } finally {
    saving.value = false
  }

  if (reminder.value === target) reminder.value = null
  await refreshNuxtData([
    'reminders-active',
    'dashboard-due-reminders',
    `vehicle-reminders-${target.workshop_id}-${target.vehicle_id}`
  ])
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="reminder?.due_date ? 'Zmień datę przypomnienia' : 'Dodaj datę przypomnienia'"
    :dismissible="!saving"
    :close="!saving"
  >
    <template #description>
      <template v-if="reminder">
        <span class="block wrap-anywhere">{{ reminder.reminder_type }}</span>
        <span class="block wrap-anywhere">
          {{ [reminder.vehicle.make, reminder.vehicle.model].filter(Boolean).join(' ') }}
          · {{ reminder.vehicle.client.full_name }}
        </span>
      </template>
    </template>

    <template #body>
      <form
        class="space-y-4"
        @submit.prevent="save"
      >
        <UFormField
          label="Data"
          required
        >
          <DateField
            v-model="dueDate"
            required
            :disabled="saving"
          />
        </UFormField>

        <UAlert
          v-if="saveError"
          color="error"
          icon="i-lucide-triangle-alert"
          :title="saveError"
        />

        <UButton
          type="submit"
          :loading="saving"
          :disabled="!dueDate || dueDate === reminder?.due_date"
          block
        >
          Zapisz datę
        </UButton>
      </form>
    </template>
  </UModal>
</template>
