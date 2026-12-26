<script setup lang="ts">
import { emptySearchResults, type SearchResults } from '~/composables/useSearch'
import { repairStatusColor, repairStatusLabel } from '~/utils/labels'

definePageMeta({ layout: 'default' })

const router = useRouter()
const { search, activeWorkshopId } = useSearch()

type SearchResponse = { query: string, results: SearchResults } | { error: true }

const { searchText, response } = toRefs(useHistoryViewState({
  searchText: '',
  response: undefined as SearchResponse | undefined
}, activeWorkshopId))
const autofocus = !searchText.value
const searching = ref(false)
const searchBusy = ref(false)
const results = computed(() => response.value && 'results' in response.value ? response.value.results : emptySearchResults)
const resultCount = computed(() => results.value.clients.length + results.value.vehicles.length + results.value.repairs.length)
const { resultsContainer, prepareLeavingResult } = useSearchResultMotion(response)

function goBack() {
  if (router.options.history.state.back) {
    router.back()
    return
  }

  return router.replace('/')
}

watch([() => searchText.value.trim(), activeWorkshopId], ([query, workshopId], previous, onCleanup) => {
  searching.value = false
  if (previous.length && workshopId !== previous[1]) response.value = undefined

  if (!query || !workshopId) {
    response.value = undefined
    searchBusy.value = false
    return
  }

  if (!previous.length && response.value && 'results' in response.value && response.value.query === query) return

  searchBusy.value = true
  let cancelled = false
  const debounceTimer = setTimeout(async () => {
    searching.value = true

    try {
      const data = await search(query)
      if (!cancelled) response.value = { query, results: data }
    } catch {
      if (!cancelled) response.value = { error: true }
    } finally {
      if (!cancelled) {
        searching.value = false
        searchBusy.value = false
      }
    }
  }, 300)

  onCleanup(() => {
    cancelled = true
    clearTimeout(debounceTimer)
  })
}, { immediate: true, flush: 'sync' })
</script>

<template>
  <UContainer class="py-6">
    <div class="mb-4 flex items-center gap-2">
      <UButton
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        class="size-11 justify-center"
        aria-label="Wróć"
        @click="goBack"
      />
      <h1 class="text-2xl font-bold">
        Szukaj
      </h1>
    </div>

    <SearchInput
      v-model="searchText"
      aria-label="Szukaj w warsztacie"
      placeholder="Numer rejestracyjny, nazwisko, telefon, VIN…"
      :autofocus="autofocus"
      class="w-full"
    />

    <SearchResultsRegion
      :busy="searchBusy"
      :pending="searching"
      :previous-row-count="response && 'results' in response ? resultCount : undefined"
      loader-class="pt-6"
    >
      <div
        ref="resultsContainer"
        class="flow-root"
      >
        <TransitionGroup
          tag="div"
          name="search-result"
          class="relative"
          @before-leave="prepareLeavingResult"
        >
          <div
            v-if="response && 'error' in response"
            key="error"
            class="pt-6"
            data-search-result
          >
            <LoadErrorAlert action="wyszukać" />
          </div>
          <div
            v-else-if="response && !resultCount"
            key="empty"
            class="pt-6"
            data-search-result
          >
            <UAlert
              icon="i-lucide-search-x"
              title="Brak wyników."
              :description="`Nic nie znaleziono dla „${response.query}”.`"
            />
          </div>

          <div
            v-if="results.clients.length"
            key="clients"
            class="pt-6"
            data-search-result
          >
            <h2 class="mb-2 text-lg font-semibold">
              Klienci
            </h2>
            <TransitionGroup
              tag="ul"
              name="search-result"
              class="record-list relative"
              @before-leave="prepareLeavingResult"
            >
              <li
                v-for="client in results.clients"
                :key="client.id"
                data-search-result
              >
                <NuxtLink
                  :to="`/klienci/${client.id}`"
                  class="flex items-center gap-3 p-2.5"
                >
                  <UIcon
                    name="i-lucide-user"
                    class="shrink-0 text-muted"
                  />
                  <div class="min-w-0">
                    <p class="truncate font-medium">
                      {{ client.full_name }}
                      <UIcon
                        name="i-lucide-square-arrow-out-up-right"
                        class="inline-block size-3.5 -translate-y-[2px] align-middle"
                        aria-hidden="true"
                      />
                    </p>
                    <p
                      v-if="client.phone"
                      class="text-sm text-muted"
                    >
                      {{ formatPhone(client.phone) }}
                    </p>
                  </div>
                </NuxtLink>
              </li>
            </TransitionGroup>
          </div>

          <div
            v-if="results.vehicles.length"
            key="vehicles"
            class="pt-6"
            data-search-result
          >
            <h2 class="mb-2 text-lg font-semibold">
              Auta
            </h2>
            <TransitionGroup
              tag="ul"
              name="search-result"
              class="record-list relative"
              @before-leave="prepareLeavingResult"
            >
              <li
                v-for="vehicle in results.vehicles"
                :key="vehicle.id"
                data-search-result
              >
                <NuxtLink
                  :to="`/auta/${vehicle.id}`"
                  class="flex items-center gap-3 p-2.5"
                >
                  <UIcon
                    name="i-lucide-car"
                    class="shrink-0 text-muted"
                  />
                  <div class="min-w-0">
                    <p class="truncate font-medium">
                      {{ vehicle.make }} {{ vehicle.model }}
                    </p>
                    <p class="truncate text-sm text-muted">
                      <span v-if="vehicle.plate">{{ formatPlate(vehicle.plate) }}</span>
                      <span v-if="vehicle.plate && vehicle.client"> · </span>
                      <span v-if="vehicle.client">{{ vehicle.client.full_name }}</span>
                    </p>
                  </div>
                </NuxtLink>
              </li>
            </TransitionGroup>
          </div>

          <div
            v-if="results.repairs.length"
            key="repairs"
            class="pt-6"
            data-search-result
          >
            <h2 class="mb-2 text-lg font-semibold">
              Naprawy
            </h2>
            <TransitionGroup
              tag="ul"
              name="search-result"
              class="record-list relative"
              @before-leave="prepareLeavingResult"
            >
              <li
                v-for="repair in results.repairs"
                :key="repair.id"
                data-search-result
              >
                <NuxtLink
                  :to="`/naprawy/${repair.id}`"
                  class="flex items-center gap-3 p-2.5"
                >
                  <UIcon
                    name="i-lucide-wrench"
                    class="shrink-0 text-muted"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <p class="truncate font-medium">
                        {{ repair.vehicle.make }} {{ repair.vehicle.model }}
                      </p>
                      <UBadge
                        v-if="repair.status !== 'zrobione'"
                        :color="repairStatusColor(repair.status)"
                        variant="subtle"
                        size="sm"
                      >
                        {{ repairStatusLabel(repair.status) }}
                      </UBadge>
                    </div>
                    <p class="truncate text-sm text-muted">
                      {{ formatDate(repair.repair_date) }} · {{ repair.vehicle.client.full_name }}
                    </p>
                    <p class="truncate text-sm text-muted">
                      {{ repair.description }}
                    </p>
                  </div>
                </NuxtLink>
              </li>
            </TransitionGroup>
          </div>
        </TransitionGroup>
      </div>
    </SearchResultsRegion>
  </UContainer>
</template>
