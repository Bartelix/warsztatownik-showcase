<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { Vehicle, VehicleInput } from '~/composables/useVehicles'

const props = defineProps<{
  initial?: VehicleInput
  loading?: boolean
  submitLabel?: string
  excludeId?: string
}>()

const emit = defineEmits<{
  submit: [payload: VehicleInput]
}>()

const initialState = {
  make: props.initial?.make ?? '',
  model: props.initial?.model ?? '',
  year: props.initial?.year?.toString() ?? '',
  engine: props.initial?.engine ?? '',
  vin: props.initial?.vin ?? '',
  plate: props.initial?.plate ?? '',
  current_mileage: props.initial?.current_mileage ?? null,
  notes: props.initial?.notes ?? ''
}
const state = reactive({ ...initialState })
const hasChanges = computed(() => hasFormChanges(state, initialState))

defineExpose({ hasChanges })

const { findByVin } = useVehicles()
const vinDuplicates = ref<Vehicle[]>([])
const checkingVin = ref(false)

async function onVinBlur() {
  const normalized = toUppercaseWithoutWhitespace(state.vin)
  if (!normalized) {
    vinDuplicates.value = []
    return
  }

  checkingVin.value = true
  try {
    const matches = await findByVin(normalized)
    vinDuplicates.value = matches.filter(match => match.id !== props.excludeId)
  } catch {
    vinDuplicates.value = []
  } finally {
    checkingVin.value = false
  }
}

watch(() => state.vin, () => {
  vinDuplicates.value = []
})

function validate(state: { make: string, year: string }): FormError[] {
  const errors: FormError[] = []
  if (!state.make.trim()) errors.push({ name: 'make', message: 'Podaj markę' })
  const year = Number(state.year)
  if (state.year && (!/^\d{4}$/.test(state.year) || year < 1900 || year > 2100)) {
    errors.push({ name: 'year', message: 'Podaj rok od 1900 do 2100' })
  }
  return errors
}

function onSubmit(event: FormSubmitEvent<typeof state>) {
  emit('submit', {
    make: event.data.make,
    model: event.data.model,
    year: event.data.year ? Number(event.data.year) : null,
    engine: event.data.engine,
    vin: event.data.vin,
    plate: event.data.plate,
    current_mileage: event.data.current_mileage,
    notes: event.data.notes
  })
}
</script>

<template>
  <UForm
    :state="state"
    :validate="validate"
    class="space-y-4"
    @submit="onSubmit"
  >
    <UFormField
      label="Marka"
      name="make"
      required
    >
      <ClearableInput
        v-model="state.make"
        class="w-full"
        placeholder="Volkswagen"
      />
    </UFormField>

    <UFormField
      label="Model"
      name="model"
    >
      <ClearableInput
        v-model="state.model"
        class="w-full"
        placeholder="Golf"
      />
    </UFormField>

    <div class="grid grid-cols-2 gap-4">
      <UFormField
        label="Rok"
        name="year"
      >
        <ClearableInput
          v-model="state.year"
          class="w-full"
          inputmode="numeric"
        />
      </UFormField>

      <UFormField
        label="Przebieg"
        name="current_mileage"
      >
        <ClearableNumberInput
          v-model="state.current_mileage"
          class="w-full"
          :min="0"
        />
      </UFormField>
    </div>

    <UFormField
      label="Silnik"
      name="engine"
    >
      <ClearableInput
        v-model="state.engine"
        class="w-full"
        placeholder="1.9 TDI 105 KM"
      />
    </UFormField>

    <UFormField
      label="Rejestracja"
      name="plate"
    >
      <ClearableInput
        v-model="state.plate"
        class="w-full"
        placeholder="WX 12345"
      />
    </UFormField>

    <UFormField
      label="VIN"
      name="vin"
    >
      <ClearableInput
        v-model="state.vin"
        class="w-full"
        @blur="onVinBlur"
      />
    </UFormField>

    <UAlert
      v-if="vinDuplicates.length"
      color="warning"
      icon="i-lucide-triangle-alert"
      title="Auto z takim numerem VIN już istnieje"
    >
      <template #description>
        <ul class="space-y-1">
          <li
            v-for="duplicate in vinDuplicates"
            :key="duplicate.id"
            class="hover:bg-accented/60"
          >
            <NuxtLink
              :to="`/auta/${duplicate.id}`"
              target="_blank"
              class="text-primary underline"
            >
              {{ duplicate.make }} {{ duplicate.model }} — zobacz
            </NuxtLink>
          </li>
        </ul>
      </template>
    </UAlert>

    <UFormField
      label="Notatki"
      name="notes"
    >
      <ClearableTextarea
        v-model="state.notes"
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
