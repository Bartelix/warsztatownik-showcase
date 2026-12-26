<script setup lang="ts">
import { useFormField } from '@nuxt/ui/composables/useFormField'

const props = withDefaults(defineProps<{
  label?: string
  disabled?: boolean
  required?: boolean
  size?: 'sm' | 'md'
}>(), { size: 'md', label: 'Data' })

const model = defineModel<string>({ required: true })
const { id, disabled, ariaAttrs, emitFormChange } = useFormField<typeof props>(props)
const open = ref(false)
const draft = ref('')
const manualError = ref('')
const selected = computed(() => parseIsoDate(model.value))
const minDate = parseIsoDate('0001-01-01')
const maxDate = parseIsoDate('9999-12-31')
const popoverContent = { 'align': 'start', 'aria-label': 'Wybierz datę' } as const

function onOpen(value: boolean) {
  open.value = value
  if (value) {
    draft.value = model.value
    manualError.value = ''
  }
}

function commit(value: string) {
  model.value = value
  emitFormChange()
  open.value = false
}

function clearDate() {
  commit('')
  if (id.value) document.getElementById(id.value)?.focus()
}

function applyDraft() {
  const value = draft.value.trim()
  if ((!value && !props.required) || parseIsoDate(value)) {
    commit(value)
  } else {
    manualError.value = 'Podaj poprawną datę w formacie RRRR-MM-DD.'
  }
}
</script>

<template>
  <div class="relative">
    <UPopover
      :open="open"
      :content="popoverContent"
      :ui="{ content: 'p-3' }"
      modal
      @update:open="onOpen"
    >
      <UButton
        :id="id"
        v-bind="ariaAttrs"
        type="button"
        :color="ariaAttrs?.['aria-invalid'] ? 'error' : 'neutral'"
        variant="outline"
        :size="size"
        :disabled="disabled"
        :aria-label="`${label}: ${model || 'wybierz datę'}`"
        trailing-icon="i-lucide-calendar-days"
        class="w-full justify-between font-normal"
        :class="{ 'pe-10': !required && model && !disabled }"
      >
        <span :class="{ 'text-muted': !model }">{{ model || 'RRRR-MM-DD' }}</span>
      </UButton>

      <template #content>
        <UCalendar
          :model-value="selected"
          :week-starts-on="1"
          :year-controls="false"
          :min-value="minDate"
          :max-value="maxDate"
          prevent-deselect
          @update:model-value="date => date && 'year' in date && commit(date.toString())"
        />

        <UFormField
          label="Wpisz datę ręcznie"
          :error="manualError || undefined"
          class="mt-3"
        >
          <div class="flex items-start gap-2">
            <ClearableInput
              v-model="draft"
              class="min-w-0 flex-1"
              placeholder="RRRR-MM-DD"
              :maxlength="10"
              @update:model-value="manualError = ''"
              @keydown.enter.prevent.stop="applyDraft"
            />
            <UButton
              type="button"
              color="neutral"
              variant="soft"
              @click="applyDraft"
            >
              Ustaw
            </UButton>
          </div>
        </UFormField>
      </template>
    </UPopover>
    <ClearFieldButton
      v-if="!required && model && !disabled"
      label="Wyczyść datę"
      class="absolute end-0.5 top-1/2 -translate-y-1/2"
      @clear="clearDate"
    />
  </div>
</template>
