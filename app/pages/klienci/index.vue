<script setup lang="ts">
definePageMeta({ layout: 'default' })

const { listPage, activeWorkshopId, pendingRemovalIds } = useClients()
const pageSize = 20
const { page, searchText } = toRefs(useHistoryViewState({ page: 1, searchText: '' }, activeWorkshopId))
const search = ref(searchText.value.trim())
const query = computed(() => searchText.value.trim())

watch(query, (value, _, onCleanup) => {
  if (!value) {
    search.value = ''
    return
  }

  const timer = setTimeout(() => {
    search.value = value
  }, 300)
  onCleanup(() => clearTimeout(timer))
})

watch([activeWorkshopId, search], () => {
  page.value = 1
}, { flush: 'sync' })

const { data: clients, status, error } = await useAsyncData(
  'clients-list',
  async (_, { signal }) => {
    const request = { page: page.value, search: search.value, workshopId: activeWorkshopId.value }
    const result = await listPage(request.page, pageSize, request.search, signal)
    return { ...result, ...request }
  },
  { watch: [activeWorkshopId, page, search] }
)

const visibleClients = computed<typeof clients.value>((previous) => {
  const result = clients.value
  if (result && result.workshopId === activeWorkshopId.value && result.search === query.value && result.page === page.value) {
    return result
  }
  return previous?.workshopId === activeWorkshopId.value ? previous : undefined
})
const visibleClientItems = computed(() => (
  visibleClients.value?.items.filter(client => !pendingRemovalIds.value.has(client.id)) ?? []
))
const isUpdating = computed(() => status.value === 'pending' || query.value !== search.value)
const matchesClientRequest = computed(() => (
  visibleClients.value?.search === query.value && visibleClients.value.page === page.value
))
const hasCurrentResults = computed(() => (
  !isUpdating.value && matchesClientRequest.value
))
const searchPending = computed(() => (
  status.value === 'pending' && query.value === search.value && !matchesClientRequest.value
))
const searchBusy = computed(() => query.value !== search.value || searchPending.value)
const showError = computed(() => Boolean(error.value) && !isUpdating.value)
const { resultsContainer, prepareLeavingResult } = useSearchResultMotion(() => [visibleClientItems.value, showError.value])

watch(visibleClients, (result) => {
  if (result && result.page === page.value && (page.value - 1) * pageSize >= result.total) page.value = 1
})
</script>

<template>
  <UContainer class="py-6">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">
        Klienci
      </h1>
      <UButton
        to="/klienci/nowy"
        icon="i-lucide-plus"
      >
        Dodaj klienta
      </UButton>
    </div>

    <SearchInput
      v-model="searchText"
      aria-label="Szukaj klientów po nazwisku lub telefonie"
      placeholder="Nazwisko lub telefon"
      class="mb-4 w-full"
    />

    <SearchResultsRegion
      :busy="searchBusy"
      :pending="searchPending"
      :previous-row-count="visibleClientItems.length"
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
            v-if="showError"
            key="error"
            data-search-result
          >
            <LoadErrorAlert action="wczytać klientów" />
          </div>

          <div
            v-else-if="visibleClients && (visibleClientItems.length || visibleClients.total > pageSize)"
            key="clients"
            data-search-result
          >
            <TransitionGroup
              tag="ul"
              name="search-result"
              :aria-busy="!hasCurrentResults"
              class="record-list relative"
              @before-leave="prepareLeavingResult"
            >
              <li
                v-for="client in visibleClientItems"
                :key="client.id"
                data-search-result
              >
                <NuxtLink
                  :to="{ path: `/klienci/${client.id}`, query: { z: 'listy-klientow' } }"
                  class="flex items-center justify-between gap-4 p-2.5"
                >
                  <div class="min-w-0">
                    <p class="font-medium wrap-anywhere">
                      {{ client.full_name }}
                    </p>
                    <p
                      v-if="client.phone"
                      class="text-sm text-muted"
                    >
                      {{ formatPhone(client.phone) }}
                    </p>
                  </div>
                  <UBadge
                    color="neutral"
                    variant="subtle"
                    class="w-15 shrink-0 self-start justify-center"
                  >
                    {{ formatVehicleCount(client.vehicleCount) }}
                  </UBadge>
                </NuxtLink>
              </li>
            </TransitionGroup>

            <ListPagination
              :model-value="visibleClients.page"
              :page-size="pageSize"
              :total="visibleClients.total"
              :disabled="!hasCurrentResults"
              @update:model-value="page = $event"
            />
          </div>

          <div
            v-else-if="visibleClients?.page === 1"
            key="empty"
            data-search-result
          >
            <UAlert
              :icon="visibleClients.search ? 'i-lucide-search-x' : 'i-lucide-users'"
              :title="visibleClients.search ? 'Nie znaleziono klientów.' : 'Brak klientów.'"
              :description="visibleClients.search ? undefined : 'Dodaj pierwszego.'"
            />
          </div>
        </TransitionGroup>
      </div>
    </SearchResultsRegion>
  </UContainer>
</template>
