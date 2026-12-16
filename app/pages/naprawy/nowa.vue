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
const leaveOpen = ref(false)
const repairForm = useTemplateRef('repairForm')
const partsEditor = useTemplateRef('partsEditor')
const vehiclePath = `/auta/${vehicleId}`
let repairId: string | undefined

function onBack() {
  if (repairForm.value?.hasChanges || partsEditor.value?.hasDraftChanges) {
    leaveOpen.value = true
    return
  }

  return navigateTo(vehiclePath)
}

function onDiscard() {
  leaveOpen.value = false
  return navigateTo(vehiclePath)
}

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
      class="mb-4 enabled:cursor-pointer"
      :disabled="loading"
      @click="onBack"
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
      description="Powrót do karty auta spowoduje utratę wpisanych danych i części."
      confirm-label="Porzuć zmiany"
      @confirm="onDiscard"
    />
  </UContainer>
</template>
