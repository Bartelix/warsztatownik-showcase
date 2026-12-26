<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { ReminderInput } from '~/composables/useReminders'
import { CUSTOM_REMINDER_TYPE, isValidReminderMileage, MAX_REMINDER_MILEAGE, reminderTypePresets } from '~/utils/reminders'

const props = defineProps<{
  vehicleId: string | null
  currentMileage?: number | null
  loading?: boolean
  submitLabel?: string
}>()

const emit = defineEmits<{
  submit: [payload: ReminderInput]
}>()

const standalone = computed(() => !props.vehicleId)
const form = useTemplateRef('form')

const monthPresets = [
  { months: 1, label: '1 miesiąc' },
  { months: 2, label: '2 miesiące' },
  { months: 3, label: '3 miesiące' },
  { months: 6, label: '6 miesięcy' },
  { months: 12, label: '12 miesięcy' }
]
const mileagePresets = [5_000, 10_000, 15_000, 20_000]

const state = reactive({
  reminder_type_choice: standalone.value ? CUSTOM_REMINDER_TYPE : reminderTypePresets[0] as string,
  reminder_type_custom: '',
  due_date: '',
  due_mileage: null as number | null,
  note: ''
})

watch(() => props.vehicleId, () => {
  state.due_mileage = null
  form.value?.clear(/^due_/)
}, { flush: 'sync' })

watch(() => state.due_mileage, (mileage) => {
  if (mileage != null) form.value?.clear('due_date')
})

function selectMonths(months: number) {
  state.due_date = addMonths(todayIso(), months)
  form.value?.clear('due_date')
}

function mileageTarget(distance: number) {
  return props.currentMileage == null ? null : props.currentMileage + distance
}

function selectDistance(distance: number) {
  const target = mileageTarget(distance)
  if (standalone.value || target == null || target > MAX_REMINDER_MILEAGE) return
  state.due_mileage = target
  form.value?.clear(/^due_/)
}

function validate(state: { reminder_type_choice: string, reminder_type_custom: string, due_date: string, due_mileage: number | null }): FormError[] {
  const errors: FormError[] = []
  if (state.reminder_type_choice === CUSTOM_REMINDER_TYPE && !state.reminder_type_custom.trim()) {
    errors.push({ name: 'reminder_type_custom', message: 'Podaj własny tekst' })
  }

  const mileage = standalone.value ? null : state.due_mileage
  if (mileage != null && !isValidReminderMileage(mileage)) {
    errors.push({ name: 'due_mileage', message: 'Podaj poprawny przebieg w pełnych kilometrach' })
  }
  if (!state.due_date && mileage == null) {
    errors.push({ name: 'due_date', message: standalone.value ? 'Podaj datę' : 'Podaj datę lub przebieg' })
  }
  return errors
}

function onSubmit(event: FormSubmitEvent<typeof state>) {
  const reminderType = event.data.reminder_type_choice === CUSTOM_REMINDER_TYPE
    ? event.data.reminder_type_custom
    : event.data.reminder_type_choice

  emit('submit', {
    reminder_type: reminderType,
    due_date: event.data.due_date || null,
    due_mileage: standalone.value ? null : (event.data.due_mileage ?? null),
    note: event.data.note
  })
}
</script>

<template>
  <UForm
    ref="form"
    :state="state"
    :validate="validate"
    class="space-y-4"
    @submit="onSubmit"
  >
    <slot />

    <ReminderTypeFields
      v-model:choice="state.reminder_type_choice"
      v-model:custom="state.reminder_type_custom"
      :custom-placeholder="standalone ? 'np. zamów materiały' : 'np. filtr paliwa'"
    />

    <div
      class="grid gap-3"
      :class="{ 'grid-cols-2': !standalone }"
    >
      <UFormField
        label="Dowolna data"
        name="due_date"
        :required="standalone"
      >
        <DateField
          v-model="state.due_date"
          :required="standalone"
          :disabled="loading"
        />
      </UFormField>

      <UFormField
        v-if="!standalone"
        label="Dowolny przebieg"
        name="due_mileage"
      >
        <ClearableNumberInput
          v-model="state.due_mileage"
          class="w-full"
          placeholder="Stan licznika w km"
          :min="0"
          :max="MAX_REMINDER_MILEAGE"
          :disabled="loading"
          disable-wheel-change
          locale="pl-PL"
        />
      </UFormField>
    </div>

    <ReminderDeadlineHint
      :due-date="state.due_date"
      :due-mileage="state.due_mileage"
      :standalone="standalone"
    />

    <USeparator label="Podpowiedzi" />

    <fieldset class="space-y-2">
      <legend class="text-sm font-medium">
        Za
      </legend>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="{ months, label } in monthPresets"
          :key="months"
          type="button"
          color="neutral"
          variant="outline"
          class="min-h-11"
          :disabled="loading"
          @click="selectMonths(months)"
        >
          {{ label }}
        </UButton>
      </div>
    </fieldset>

    <fieldset
      v-if="!standalone"
      class="space-y-2"
    >
      <legend class="text-sm font-medium">
        Po przejechaniu
      </legend>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="distance in mileagePresets"
          :key="distance"
          type="button"
          color="neutral"
          variant="outline"
          class="min-h-11"
          :disabled="loading || currentMileage == null || currentMileage + distance > MAX_REMINDER_MILEAGE"
          @click="selectDistance(distance)"
        >
          {{ formatMileage(distance) }}
        </UButton>
      </div>
      <p
        v-if="currentMileage == null"
        class="text-sm text-muted"
      >
        Brak aktualnego przebiegu auta. Wpisz docelowy stan licznika powyżej.
      </p>
    </fieldset>

    <UFormField
      label="Notatka"
      name="note"
    >
      <ClearableTextarea
        v-model="state.note"
        class="w-full"
        :rows="3"
      />
    </UFormField>

    <UButton
      type="submit"
      :loading="loading"
      block
    >
      {{ submitLabel ?? 'Zapisz' }}
    </UButton>
  </UForm>
</template>
