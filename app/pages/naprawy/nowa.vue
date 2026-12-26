<script setup lang="ts">
import type { RepairInput } from '~/composables/useRepairs'

definePageMeta({ layout: 'default' })

const route = useRoute()
const vehicleId = typeof route.query.auto === 'string' ? route.query.auto : ''

if (!vehicleId) {
  throw createError({ statusCode: 400, statusMessage: 'Nie wskazano auta', fatal: true })
}

const { create, activeWorkshopId } = useRepairs()
const { getById: getVehicleById } = useVehicles()

const { data: vehicle, error: vehicleError } = await useAsyncData(`repair-new-vehicle-${vehicleId}`, () => getVehicleById(vehicleId))

if (vehicleError.value) {
  throw createError({ statusCode: 503, statusMessage: 'Brak połączenia', fatal: true })
}
if (!vehicle.value) {
  throw createError({ statusCode: 404, statusMessage: 'Nie znaleziono auta', fatal: true })
}

const loading = ref(false)
const errorMessage = ref('')
const repairForm = useTemplateRef('repairForm')
const partsEditor = useTemplateRef('partsEditor')
const vehiclePath = `/auta/${vehicleId}`
const { saved, leaveOpen, finishLeaveConfirmation } = useUnsavedChangesGuard(
  () => repairForm.value?.hasChanges || partsEditor.value?.hasDraftChanges,
  loading
)
let repairId: string | undefined

async function onSubmit(payload: RepairInput) {
  if (loading.value || !partsEditor.value) return

  const parts = partsEditor.value.collectDraftParts()
  if (!parts) {
    errorMessage.value = 'Wpisz nazwę każdej uzupełnionej części.'
    return
  }

  errorMessage.value = ''
  loading.value = true

  try {
    repairId ??= crypto.randomUUID()
    await create(repairId, vehicleId, payload, parts)
    saved.value = true
    await refreshNuxtData([
      `vehicle-${vehicleId}`,
      `vehicle-${vehicleId}-repairs`,
      'dashboard-repairs',
      'dashboard-due-reminders',
      `repair-part-suppliers-${activeWorkshopId.value}`
    ])
    await navigateTo(vehiclePath)
  } catch {
    errorMessage.value = 'Nie udało się zapisać naprawy. Spróbuj ponownie.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UContainer
    v-if="vehicle"
    class="max-w-md py-6"
  >
    <UButton
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      class="mb-4"
      :disabled="loading"
      :to="vehiclePath"
    >
      {{ vehicle.make }} {{ vehicle.model }}
    </UButton>

    <h1 class="mb-6 text-2xl font-bold">
      Nowa naprawa
    </h1>

    <VehicleReminderList :vehicle="vehicle" />

    <RepairForm
      ref="repairForm"
      :loading="loading"
      :last-known-mileage="vehicle.current_mileage"
      submit-label="Zapisz naprawę"
      @submit="onSubmit"
    >
      <fieldset
        :disabled="loading"
        class="min-w-0"
      >
        <legend class="mb-2 text-lg font-semibold">
          Części
        </legend>
        <PartsEditor ref="partsEditor" />
      </fieldset>
    </RepairForm>

    <UAlert
      v-if="errorMessage"
      class="mt-4"
      color="error"
      icon="i-lucide-triangle-alert"
      :title="errorMessage"
    />

    <ConfirmDeleteModal
      v-model:open="leaveOpen"
      title="Porzucić nową naprawę?"
      description="Opuszczenie formularza spowoduje utratę wpisanych danych i części."
      confirm-label="Porzuć zmiany"
      @confirm="finishLeaveConfirmation(true)"
    />
  </UContainer>
</template>
