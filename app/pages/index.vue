<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { dashboardRepairStatuses, type DashboardRepair, type DashboardRepairStatus } from '~/composables/useRepairs'
import { appointmentStatusColor, appointmentStatusLabel, repairStatusColor, repairStatusLabel, repairStatusLabels, type RepairStatus } from '~/utils/labels'

definePageMeta({ layout: 'default' })

const { listForDashboard, updateStatus, activeWorkshopId } = useRepairs()
const { listToday } = useAppointments()
const { listDue } = useReminders()
const toast = useToast()
const repairsHeader = useTemplateRef<HTMLElement>('repairsHeader')
const repairPageSize = 20
const repairPage = ref(1)
const repairStatus = ref<DashboardRepairStatus | null>(null)
const repairDateFrom = ref('')
const repairDateTo = ref('')
const repairSearchText = ref('')
const repairSearch = ref('')
const repairQuery = computed(() => repairSearchText.value.trim())
const repairDateError = computed(() => Boolean(repairDateFrom.value && repairDateTo.value && repairDateFrom.value > repairDateTo.value))
const hasRepairFilters = computed(() => Boolean(
  repairSearchText.value || repairSearch.value || repairDateFrom.value || repairDateTo.value || repairStatus.value
))

function clearRepairFilters() {
  repairSearchText.value = ''
  repairSearch.value = ''
  repairDateFrom.value = ''
  repairDateTo.value = ''
  repairStatus.value = null
  repairPage.value = 1
}

watch(repairQuery, (value, _, onCleanup) => {
  if (!value) {
    repairSearch.value = ''
    return
  }

  const timer = setTimeout(() => {
    repairSearch.value = value
  }, 300)
  onCleanup(() => clearTimeout(timer))
})

watch([activeWorkshopId, repairStatus, repairDateFrom, repairDateTo, repairSearch], () => {
  repairPage.value = 1
}, { flush: 'sync' })

const repairsData = useAsyncData(
  'dashboard-repairs',
  async (_, { signal }) => {
    const request = {
      page: repairPage.value,
      pageSize: repairPageSize,
      status: repairStatus.value,
      dateFrom: repairDateFrom.value,
      dateTo: repairDateTo.value,
      search: repairSearch.value
    }
    const workshopId = activeWorkshopId.value
    const result = repairDateError.value ? { items: [], total: 0 } : await listForDashboard(request, signal)
    return { ...result, ...request, workshopId }
  },
  { watch: [activeWorkshopId, repairPage, repairStatus, repairDateFrom, repairDateTo, repairSearch] }
)
const { data: repairs, status, error, refresh: refreshRepairs } = repairsData
const visibleRepairs = computed<typeof repairs.value>((previous) => {
  const result = repairs.value
  if (
    !repairDateError.value
    && result
    && result.workshopId === activeWorkshopId.value
    && result.search === repairQuery.value
    && result.page === repairPage.value
    && result.status === repairStatus.value
    && result.dateFrom === repairDateFrom.value
    && result.dateTo === repairDateTo.value
  ) return result
  return previous?.workshopId === activeWorkshopId.value ? previous : undefined
})
const matchesRepairRequest = computed(() => (
  visibleRepairs.value?.page === repairPage.value
  && visibleRepairs.value.status === repairStatus.value
  && visibleRepairs.value.dateFrom === repairDateFrom.value
  && visibleRepairs.value.dateTo === repairDateTo.value
  && visibleRepairs.value.search === repairQuery.value
))
const hasCurrentRepairs = computed(() => status.value === 'success' && matchesRepairRequest.value)

const repairSearchPending = computed(() => (
  !repairDateError.value && status.value === 'pending' && repairQuery.value === repairSearch.value
  && !matchesRepairRequest.value
))
const repairSearchBusy = computed(() => (
  !repairDateError.value && (repairQuery.value !== repairSearch.value || repairSearchPending.value)
))
const showRepairError = computed(() => (
  !repairDateError.value && status.value === 'error' && Boolean(error.value) && repairQuery.value === repairSearch.value
))
const { resultsContainer, prepareLeavingResult } = useSearchResultMotion(() => [
  visibleRepairs.value, showRepairError.value, repairDateError.value
])

watch(visibleRepairs, (result) => {
  if (result?.page !== repairPage.value) return
  const lastPage = Math.max(1, Math.ceil(result.total / repairPageSize))
  if (repairPage.value > lastPage) repairPage.value = lastPage
})

const appointmentsData = useAsyncData(
  'dashboard-today-appointments',
  () => listToday(),
  { watch: [activeWorkshopId] }
)
const dueRemindersData = useAsyncData(
  'dashboard-due-reminders',
  () => listDue(),
  { watch: [activeWorkshopId] }
)
const { data: appointments, status: appointmentsStatus, error: appointmentsError } = appointmentsData
const { data: dueReminders, error: dueRemindersError } = dueRemindersData

await Promise.all([repairsData, appointmentsData, dueRemindersData])

const repairStatuses = Object.keys(repairStatusLabels) as RepairStatus[]
const pendingStatusChange = ref<{ repair: DashboardRepair, newStatus: RepairStatus } | null>(null)
const updatingRepairIds = ref(new Set<string>())

function repairStatusItems(repair: DashboardRepair): DropdownMenuItem[] {
  return repairStatuses.map(newStatus => ({
    label: repairStatusLabels[newStatus],
    disabled: newStatus === repair.status,
    icon: newStatus === repair.status ? 'i-lucide-check' : undefined,
    onSelect: () => { pendingStatusChange.value = { repair, newStatus } }
  }))
}

function onStatusDialogOpenChange(open: boolean) {
  if (!open) pendingStatusChange.value = null
}

async function confirmRepairStatusChange() {
  const change = pendingStatusChange.value
  if (!change) return

  pendingStatusChange.value = null
  const { repair, newStatus } = change
  if (newStatus === repair.status || updatingRepairIds.value.has(repair.id)) return
  if (repair.workshop_id !== activeWorkshopId.value) return

  updatingRepairIds.value.add(repair.id)
  try {
    await updateStatus(repair.id, newStatus)
    if (repair.workshop_id !== activeWorkshopId.value) return

    await Promise.all([
      refreshRepairs(),
      refreshNuxtData([`repair-${repair.id}`, `vehicle-${repair.vehicle_id}-repairs`])
    ])

    if (newStatus === 'rozliczone') {
      toast.add({ title: 'Naprawa oznaczona jako rozliczona.', color: 'success' })
    }
  } catch {
    toast.add({ title: 'Nie udało się zmienić statusu naprawy. Spróbuj ponownie.', color: 'error' })
  } finally {
    updatingRepairIds.value.delete(repair.id)
  }
}
</script>

<template>
  <UContainer class="py-6">
    <h1 class="mb-4 text-2xl font-bold">
      Warsztatownik
    </h1>

    <LoadErrorAlert
      v-if="dueRemindersError"
      class="mb-6"
      action="wczytać przypomnień"
    />

    <template v-else-if="dueReminders?.length">
      <h2 class="mb-2 text-lg font-semibold">
        Do przypomnienia
      </h2>
      <ul class="record-list mb-6">
        <li
          v-for="reminder in dueReminders"
          :key="reminder.id"
        >
          <NuxtLink
            :to="`/auta/${reminder.vehicle.id}`"
            class="flex items-start justify-between gap-4 p-2.5"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-error">
                {{ reminder.reminder_type }}
              </p>
              <p class="mt-0.5 truncate text-sm text-muted">
                {{ reminder.vehicle.make }} {{ reminder.vehicle.model }} · {{ reminder.vehicle.client.full_name }}
              </p>
              <p class="mt-0.5 text-sm text-muted">
                {{ reminderDueSummary(reminder) }}
              </p>
            </div>
            <UIcon
              name="i-lucide-chevron-right"
              class="mt-1 shrink-0 text-muted"
            />
          </NuxtLink>
        </li>
      </ul>
    </template>

    <h2 class="mb-2 text-lg font-semibold">
      Dziś
    </h2>

    <div
      v-if="appointmentsStatus === 'pending'"
      class="py-6 text-center text-muted"
    >
      Wczytywanie…
    </div>

    <LoadErrorAlert
      v-else-if="appointmentsError"
      class="mb-6"
      action="wczytać wizyt"
    />

    <UAlert
      v-else-if="!appointments?.length"
      class="mb-6"
      icon="i-lucide-calendar-check"
      title="Brak wizyt na dziś."
    />

    <ul
      v-else
      class="record-list mb-6"
    >
      <li
        v-for="appointment in appointments"
        :key="appointment.id"
      >
        <NuxtLink
          to="/terminarz"
          class="flex items-start justify-between gap-4 p-2.5"
        >
          <div
            class="min-w-0 flex-1"
            :class="{ 'opacity-50 line-through': appointment.status === 'odwolana' }"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-medium">
                {{ appointment.appointment_time ? formatTime(appointment.appointment_time) : 'Bez godziny' }}
              </span>
              <UBadge
                :color="appointmentStatusColor(appointment.status)"
                variant="subtle"
                size="sm"
              >
                {{ appointmentStatusLabel(appointment.status) }}
              </UBadge>
            </div>
            <p class="mt-0.5 truncate">
              <span
                v-if="appointment.client"
                class="font-medium"
              >
                {{ appointment.client.full_name }}
              </span>
              <span
                v-else
                class="font-medium"
              >
                {{ appointment.title }}
              </span>
            </p>
            <p
              v-if="appointment.vehicle"
              class="mt-0.5 text-sm text-muted"
            >
              {{ appointment.vehicle.make }} {{ appointment.vehicle.model }}
            </p>
          </div>
          <UIcon
            name="i-lucide-chevron-right"
            class="mt-1 shrink-0 text-muted"
          />
        </NuxtLink>
      </li>
    </ul>

    <div
      ref="repairsHeader"
      class="mb-2 flex scroll-mt-20 items-center justify-between gap-2"
    >
      <h2 class="min-w-0 truncate text-lg leading-7 font-semibold">
        Pozostałe naprawy
      </h2>
      <UButton
        v-if="hasRepairFilters"
        color="neutral"
        variant="ghost"
        size="sm"
        class="relative h-7 shrink-0 py-0 whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-2"
        @click="clearRepairFilters"
      >
        Wyczyść filtry
      </UButton>
    </div>

    <SearchInput
      v-model="repairSearchText"
      aria-label="Szukaj w pozostałych naprawach"
      placeholder="Opis, klient, auto lub część"
      :maxlength="120"
      class="mb-3 w-full"
    />

    <div
      class="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
      role="group"
      aria-label="Filtr statusu naprawy"
    >
      <UButton
        v-for="filter in [null, ...dashboardRepairStatuses]"
        :key="filter ?? 'all'"
        :aria-pressed="repairStatus === filter"
        :color="filter ? repairStatusColor(filter) : 'primary'"
        :variant="repairStatus === filter ? 'solid' : 'subtle'"
        class="min-h-11 justify-center text-center"
        @click="repairStatus = filter"
      >
        {{ filter ? repairStatusLabel(filter) : 'Wszystkie' }}
      </UButton>
    </div>

    <div class="mb-4">
      <div class="grid grid-cols-2 gap-2">
        <UFormField label="Data naprawy od">
          <DateField
            v-model="repairDateFrom"
            label="Data naprawy od"
          />
        </UFormField>
        <UFormField label="Data naprawy do">
          <DateField
            v-model="repairDateTo"
            label="Data naprawy do"
          />
        </UFormField>
      </div>
      <p
        v-if="repairDateError"
        role="alert"
        class="mt-2 text-sm text-error"
      >
        Data początkowa musi być wcześniejsza lub równa dacie końcowej.
      </p>
    </div>

    <SearchResultsRegion
      :busy="repairSearchBusy"
      :pending="repairSearchPending"
      :previous-row-count="visibleRepairs?.items.length"
    >
      <div
        ref="resultsContainer"
        class="flow-root"
      >
        <TransitionGroup
          :key="activeWorkshopId ?? undefined"
          tag="div"
          name="search-result"
          class="relative"
          @before-leave="prepareLeavingResult"
        >
          <div
            v-if="showRepairError"
            key="error"
            data-search-result
          >
            <LoadErrorAlert action="wczytać napraw" />
          </div>

          <div
            v-else-if="!repairDateError && visibleRepairs?.items.length"
            key="repairs"
            data-search-result
          >
            <TransitionGroup
              tag="ul"
              name="search-result"
              class="record-list relative"
              :aria-busy="!hasCurrentRepairs"
              @before-leave="prepareLeavingResult"
            >
              <li
                v-for="repair in visibleRepairs.items"
                :key="repair.id"
                data-search-result
                class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 p-2.5"
              >
                <NuxtLink
                  :to="`/naprawy/${repair.id}`"
                  class="col-span-full row-start-1 grid grid-cols-subgrid"
                >
                  <div class="min-h-11 min-w-0">
                    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p class="truncate font-medium">
                        {{ repair.vehicle.make }} {{ repair.vehicle.model }}
                      </p>
                      <UBadge
                        :color="repairStatusColor(repair.status)"
                        variant="subtle"
                        size="sm"
                      >
                        {{ repair.status === 'zrobione' ? 'Zrobione · do rozliczenia' : repairStatusLabel(repair.status) }}
                      </UBadge>
                    </div>
                    <p class="mt-0.5 truncate text-sm text-muted">
                      {{ formatDate(repair.repair_date) }} · {{ repair.vehicle.client.full_name }}
                    </p>
                  </div>
                  <p class="col-span-full mt-0.5 text-sm wrap-anywhere text-muted">
                    {{ repair.description }}
                  </p>
                  <p
                    v-if="repair.parts.length"
                    class="col-span-full mt-1 text-sm wrap-anywhere text-muted"
                  >
                    Części: {{ repair.parts.map(part => part.name).join(', ') }}
                  </p>
                </NuxtLink>
                <UDropdownMenu
                  :items="repairStatusItems(repair)"
                  :content="{ align: 'end' }"
                >
                  <UButton
                    color="neutral"
                    variant="outline"
                    trailing-icon="i-lucide-chevron-down"
                    :loading="updatingRepairIds.has(repair.id)"
                    :aria-label="`${repairStatusLabel(repair.status)} · zmień status naprawy · ${repair.vehicle.make} ${repair.vehicle.model} · ${repair.vehicle.client.full_name}`"
                    class="col-start-2 row-start-1 min-h-11"
                  >
                    {{ repairStatusLabel(repair.status) }}
                  </UButton>
                </UDropdownMenu>
              </li>
            </TransitionGroup>

            <ListPagination
              :model-value="visibleRepairs.page"
              :page-size="repairPageSize"
              :total="visibleRepairs.total"
              :disabled="!hasCurrentRepairs"
              :scroll-target="repairsHeader"
              @update:model-value="repairPage = $event"
            />
          </div>

          <div
            v-else-if="!repairDateError && visibleRepairs?.page === 1"
            key="empty"
            data-search-result
          >
            <UAlert
              icon="i-lucide-circle-check"
              :title="visibleRepairs.search || visibleRepairs.status || visibleRepairs.dateFrom || visibleRepairs.dateTo ? 'Brak pasujących napraw.' : 'Brak napraw do wykonania lub rozliczenia.'"
            />
          </div>
        </TransitionGroup>
      </div>
    </SearchResultsRegion>

    <UModal
      :open="pendingStatusChange !== null"
      title="Zmienić status naprawy?"
      :description="pendingStatusChange ? `${pendingStatusChange.repair.vehicle.make} ${pendingStatusChange.repair.vehicle.model} otrzyma status „${repairStatusLabels[pendingStatusChange.newStatus]}”.` : undefined"
      @update:open="onStatusDialogOpenChange"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            @click="pendingStatusChange = null"
          >
            Anuluj
          </UButton>
          <UButton @click="confirmRepairStatusChange">
            Zmień status
          </UButton>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
