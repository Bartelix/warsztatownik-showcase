<script setup lang="ts">
import type { ReminderInput, ReminderWithVehicle } from '~/composables/useReminders'
import { getReminderChanges } from '~/composables/useReminders'
import { CUSTOM_REMINDER_TYPE, reminderTypePresets } from '~/utils/reminders'

const reminder = defineModel<ReminderWithVehicle | null>({ required: true })
const { updateReminder, activeWorkshopId } = useReminders()
const typeChoice = ref<string>(CUSTOM_REMINDER_TYPE)
const customType = ref('')
const dueDate = ref('')
const dueMileage = ref<number | null>(null)
const note = ref('')
const saving = ref(false)
const saveError = ref('')
const canEditMileage = computed(() => reminder.value?.vehicle_id != null)
const reminderType = computed(() => typeChoice.value === CUSTOM_REMINDER_TYPE ? customType.value : typeChoice.value)
const input = computed<ReminderInput>(() => ({
  reminder_type: reminderType.value,
  due_date: dueDate.value || null,
  due_mileage: canEditMileage.value ? (dueMileage.value ?? null) : null,
  note: note.value
}))
const missingType = computed(() => !reminderType.value.trim())
const missingDeadline = computed(() => !input.value.due_date && input.value.due_mileage === null)
const invalidMileage = computed(() => input.value.due_mileage !== null && !isValidReminderMileage(input.value.due_mileage))
const canSave = computed(() => reminder.value && !saving.value && !missingType.value && !missingDeadline.value && !invalidMileage.value
  && Object.keys(getReminderChanges(reminder.value, input.value)).length > 0)

const open = computed({
  get: () => reminder.value !== null,
  set: (value) => {
    if (!value) reminder.value = null
  }
})

watch(reminder, (target) => {
  if (!target) return
  const preset = reminderTypePresets.find(type => type === target.reminder_type.trim())
  typeChoice.value = preset ?? CUSTOM_REMINDER_TYPE
  customType.value = preset ? '' : target.reminder_type
  dueDate.value = target.due_date ?? ''
  dueMileage.value = target.due_mileage
  note.value = target.note ?? ''
  saveError.value = ''
}, { immediate: true })

watch(activeWorkshopId, () => {
  reminder.value = null
})

async function save() {
  const target = reminder.value
  if (!target || !canSave.value) return

  saving.value = true
  saveError.value = ''
  try {
    await updateReminder(target, input.value)
    if (reminder.value === target) reminder.value = null
  } catch {
    if (reminder.value === target) {
      saveError.value = 'Nie udało się zapisać przypomnienia. Spróbuj ponownie.'
    }
    return
  } finally {
    saving.value = false
  }

  const keys = ['reminders-active', 'dashboard-due-reminders']
  if (target.vehicle_id) keys.push(`vehicle-reminders-${target.workshop_id}-${target.vehicle_id}`)
  await refreshNuxtData(keys)
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Edytuj przypomnienie"
    :dismissible="!saving"
    :close="!saving"
  >
    <template #description>
      <span
        v-if="reminder?.vehicle"
        class="block wrap-anywhere"
      >
        {{ [reminder.vehicle.make, reminder.vehicle.model].filter(Boolean).join(' ') }}
        · {{ reminder.vehicle.client.full_name }}
      </span>
      <span v-else>Przypomnienie bez auta</span>
    </template>

    <template #body>
      <form
        class="space-y-4"
        @submit.prevent.stop="save"
      >
        <ReminderTypeFields
          v-model:choice="typeChoice"
          v-model:custom="customType"
          :custom-placeholder="canEditMileage ? 'np. filtr paliwa' : 'np. zamów materiały'"
          :custom-error="missingType ? 'Podaj własny tekst' : undefined"
          :disabled="saving"
        />

        <UFormField
          label="Data"
          :required="!canEditMileage"
          :error="missingDeadline ? (canEditMileage ? 'Podaj datę lub przebieg' : 'Podaj datę') : undefined"
        >
          <DateField
            v-model="dueDate"
            :required="!canEditMileage"
            :disabled="saving"
          />
        </UFormField>

        <UFormField
          v-if="canEditMileage"
          label="Przebieg"
          :error="invalidMileage ? 'Podaj poprawny przebieg w pełnych kilometrach' : undefined"
        >
          <ClearableNumberInput
            v-model="dueMileage"
            placeholder="Docelowy stan licznika w km"
            :min="0"
            :max="MAX_REMINDER_MILEAGE"
            :disabled="saving"
            disable-wheel-change
            locale="pl-PL"
          />
        </UFormField>

        <ReminderDeadlineHint
          :due-date="dueDate"
          :due-mileage="dueMileage"
          :standalone="!canEditMileage"
        />

        <UFormField label="Notatka">
          <ClearableTextarea
            v-model="note"
            class="w-full"
            :rows="3"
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
          :disabled="!canSave"
          block
        >
          Zapisz zmiany
        </UButton>
      </form>
    </template>
  </UModal>
</template>
