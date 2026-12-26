<script setup lang="ts">
import type { ReminderInput } from '~/composables/useReminders'

definePageMeta({ layout: 'default' })

const { listActivePage, create, activeWorkshopId } = useReminders()
const { listForReminderPicker } = useVehicles()
const toast = useToast()
const pageSize = 20
const { page, searchText, dateFrom, dateTo } = toRefs(useHistoryViewState({
  page: 1,
  searchText: '',
  dateFrom: '',
  dateTo: ''
}, activeWorkshopId))
const search = ref(searchText.value.trim())
const searchQuery = computed(() => searchText.value.trim())
const dateRangeInvalid = computed(() => isReminderDateRangeInvalid(dateFrom.value, dateTo.value))
const hasFilters = computed(() => Boolean(search.value || dateFrom.value || dateTo.value))

watch(searchQuery, (value, _, onCleanup) => {
  if (!value) {
    search.value = ''
    return
  }

  const timer = setTimeout(() => {
    search.value = value
  }, 300)
  onCleanup(() => clearTimeout(timer))
})

watch([activeWorkshopId, search, dateFrom, dateTo], () => {
  page.value = 1
}, { flush: 'sync' })

const { data: reminders, status, error } = await useAsyncData(
  'reminders-active',
  async (_, { signal }) => {
    const workshopId = activeWorkshopId.value
    const filters = { search: search.value, dateFrom: dateFrom.value, dateTo: dateTo.value }
    const result = dateRangeInvalid.value ? { items: [], total: 0 } : await listActivePage(page.value, pageSize, filters, signal)
    return { ...result, workshopId }
  },
  { watch: [activeWorkshopId, page, search, dateFrom, dateTo] }
)
const pending = computed(() => status.value === 'pending')
const isLoading = computed(() => pending.value || searchQuery.value !== search.value)
const visibleReminders = computed(() => reminders.value?.workshopId === activeWorkshopId.value ? reminders.value : undefined)

watch(visibleReminders, (result) => {
  if (result && (page.value - 1) * pageSize >= result.total) page.value = 1
})

const createOpen = ref(false)
const saving = ref(false)
const saveError = ref('')
const vehicleSearchText = ref('')
const vehicleSearchId = useId()
const vehicleSearch = ref('')
interface VehicleOption {
  id: string | null
  label: string
  currentMileage: number | null
}

const noVehicle: VehicleOption = { id: null, label: 'Bez auta', currentMileage: null }
const selectedVehicle = ref<VehicleOption>(noVehicle)

watch(vehicleSearchText, (value, _, onCleanup) => {
  const timer = setTimeout(() => {
    vehicleSearch.value = value.trim()
  }, 250)
  onCleanup(() => clearTimeout(timer))
})

const { data: vehicles, status: vehiclesStatus, error: vehiclesError, refresh: refreshVehicles } = useAsyncData(
  'reminder-vehicle-picker',
  (_, { signal }) => createOpen.value ? listForReminderPicker(vehicleSearch.value, signal) : Promise.resolve([]),
  { server: false, immediate: false, watch: [createOpen, vehicleSearch] }
)

const vehicleOptions = computed<VehicleOption[]>(() => [
  noVehicle,
  ...(vehicles.value ?? []).map(vehicle => ({
    id: vehicle.id,
    label: [
      [vehicle.make, vehicle.model].filter(Boolean).join(' '),
      vehicle.plate ?? vehicle.vin,
      vehicle.client?.full_name
    ].filter(Boolean).join(' · '),
    currentMileage: vehicle.current_mileage
  }))
])

watch(activeWorkshopId, () => {
  createOpen.value = false
  selectedVehicle.value = noVehicle
})

function openCreate() {
  selectedVehicle.value = noVehicle
  vehicleSearchText.value = ''
  vehicleSearch.value = ''
  saveError.value = ''
  createOpen.value = true
}

async function save(input: ReminderInput) {
  const workshopId = activeWorkshopId.value
  if (!createOpen.value || !workshopId || saving.value) return

  const vehicleId = selectedVehicle.value?.id ?? null
  saving.value = true
  saveError.value = ''
  try {
    await create(vehicleId, input)
  } catch {
    if (activeWorkshopId.value === workshopId) {
      saveError.value = 'Nie udało się dodać przypomnienia. Spróbuj ponownie.'
    }
    return
  } finally {
    saving.value = false
  }

  createOpen.value = false
  toast.add({ title: 'Dodano przypomnienie', icon: 'i-lucide-check' })

  const keys = ['reminders-active', 'dashboard-due-reminders']
  if (vehicleId) keys.push(`vehicle-reminders-${workshopId}-${vehicleId}`, `vehicle-${vehicleId}-reminder-count`)
  await refreshNuxtData(keys)
}
</script>

<template>
  <UContainer class="py-6">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-bold">
        Przypomnienia
      </h1>
      <UButton
        icon="i-lucide-plus"
        :disabled="!activeWorkshopId || saving"
        @click="openCreate"
      >
        Dodaj przypomnienie
      </UButton>
    </div>

    <ReminderFilters
      v-model:search="searchText"
      v-model:date-from="dateFrom"
      v-model:date-to="dateTo"
    />

    <SearchResultsRegion
      v-if="!dateRangeInvalid"
      :busy="isLoading"
      :pending="pending"
      :previous-row-count="visibleReminders?.items.length"
      loader-label="Pobieranie przypomnień"
    >
      <LoadErrorAlert
        v-if="!isLoading && error"
        action="wczytać przypomnień"
      />

      <UAlert
        v-else-if="!isLoading && !visibleReminders?.items.length"
        icon="i-lucide-bell-off"
        :title="hasFilters ? 'Brak przypomnień pasujących do filtrów.' : 'Brak aktywnych przypomnień.'"
      />

      <ReminderList
        v-else-if="visibleReminders?.items.length"
        :reminders="visibleReminders.items"
      />
    </SearchResultsRegion>

    <ListPagination
      v-if="!dateRangeInvalid && !isLoading && status === 'success' && visibleReminders"
      v-model="page"
      :page-size="pageSize"
      :total="visibleReminders.total"
    />

    <UModal
      v-model:open="createOpen"
      title="Nowe przypomnienie"
      :dismissible="!saving"
      :close="!saving"
    >
      <template #body>
        <ReminderForm
          v-if="createOpen"
          :vehicle-id="selectedVehicle?.id ?? null"
          :current-mileage="selectedVehicle?.currentMileage"
          :loading="saving"
          submit-label="Dodaj przypomnienie"
          @submit="save"
        >
          <UFormField
            label="Auto"
            hint="Opcjonalnie"
          >
            <USelectMenu
              v-model="selectedVehicle"
              v-model:search-term="vehicleSearchText"
              :items="vehicleOptions"
              by="id"
              ignore-filter
              :loading="vehiclesStatus === 'pending' || vehicleSearchText.trim() !== vehicleSearch"
              :disabled="saving"
              :search-input="{ id: vehicleSearchId, placeholder: 'Marka, model, rejestracja lub VIN', ui: { base: 'pe-10' } }"
              class="w-full min-h-11"
            >
              <template #content-top>
                <div class="relative">
                  <ClearFieldButton
                    v-if="vehicleSearchText"
                    :input-id="vehicleSearchId"
                    label="Wyczyść wyszukiwanie auta"
                    class="absolute end-0.5 top-0 z-10"
                  />
                </div>
              </template>
            </USelectMenu>
            <p
              v-if="vehicleSearch && !vehicles?.length && vehiclesStatus === 'success'"
              class="mt-1 text-sm text-muted"
            >
              Brak aut pasujących do wyszukiwania.
            </p>
            <div
              v-if="vehiclesError"
              class="mt-1 flex flex-wrap items-center gap-1 text-sm text-error"
              role="alert"
            >
              Nie udało się wczytać aut.
              <UButton
                color="neutral"
                variant="ghost"
                class="min-h-11"
                @click="refreshVehicles()"
              >
                Spróbuj ponownie
              </UButton>
            </div>
          </UFormField>
        </ReminderForm>
        <UAlert
          v-if="saveError"
          class="mt-4"
          color="error"
          icon="i-lucide-triangle-alert"
          :title="saveError"
        />
      </template>
    </UModal>
  </UContainer>
</template>
