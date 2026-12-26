<script setup lang="ts">
const search = defineModel<string>('search', { required: true })
const dateFrom = defineModel<string>('dateFrom', { required: true })
const dateTo = defineModel<string>('dateTo', { required: true })
const dateRangeInvalid = computed(() => isReminderDateRangeInvalid(dateFrom.value, dateTo.value))

function clearFilters() {
  search.value = ''
  dateFrom.value = ''
  dateTo.value = ''
}
</script>

<template>
  <div
    class="mb-4 space-y-2"
    role="group"
    aria-label="Filtry przypomnień"
  >
    <div class="flex flex-wrap items-center gap-2">
      <SearchInput
        v-model="search"
        aria-label="Szukaj przypomnień po rodzaju lub notatce"
        placeholder="Rodzaj lub notatka"
        class="w-full sm:w-auto sm:flex-1"
        :ui="{ base: 'min-h-11' }"
      />
      <UButton
        v-if="search || dateFrom || dateTo"
        color="neutral"
        variant="ghost"
        class="min-h-11"
        @click="clearFilters"
      >
        Wyczyść filtry
      </UButton>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <UFormField label="Termin od">
        <DateField
          v-model="dateFrom"
          label="Termin od"
        />
      </UFormField>
      <UFormField label="Termin do">
        <DateField
          v-model="dateTo"
          label="Termin do"
        />
      </UFormField>
    </div>
    <p
      v-if="dateRangeInvalid"
      role="alert"
      class="text-sm text-error"
    >
      Data początkowa musi być wcześniejsza lub równa dacie końcowej.
    </p>
  </div>
</template>
