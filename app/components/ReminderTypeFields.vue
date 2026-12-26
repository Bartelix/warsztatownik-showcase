<script setup lang="ts">
import { CUSTOM_REMINDER_TYPE, reminderTypePresets } from '~/utils/reminders'

defineProps<{
  customPlaceholder: string
  customError?: string
  disabled?: boolean
}>()

const choice = defineModel<string>('choice', { required: true })
const custom = defineModel<string>('custom', { required: true })

const typeOptions = [
  ...reminderTypePresets.map(type => ({ label: type, value: type })),
  { label: 'Własny', value: CUSTOM_REMINDER_TYPE }
]
</script>

<template>
  <UFormField
    label="Rodzaj"
    name="reminder_type_choice"
    required
  >
    <USelect
      v-model="choice"
      :items="typeOptions"
      :disabled="disabled"
      class="w-full"
    />
  </UFormField>

  <UFormField
    v-if="choice === CUSTOM_REMINDER_TYPE"
    label="Własny tekst"
    name="reminder_type_custom"
    :error="customError"
    required
  >
    <ClearableInput
      v-model="custom"
      class="w-full"
      :placeholder="customPlaceholder"
      :disabled="disabled"
    />
  </UFormField>
</template>
