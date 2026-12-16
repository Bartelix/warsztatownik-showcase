<script setup lang="ts">
import type { RepairPartInput } from '~/composables/useRepairs'

defineProps<{
  suppliers: string[]
}>()

const part = defineModel<RepairPartInput>({ required: true })
const supplierSearchTerm = ref('')
const supplierMenu = useTemplateRef<{ viewportRef?: HTMLElement }>('supplierMenu')
useSearchResultMotion(supplierSearchTerm, computed(() => supplierMenu.value?.viewportRef))
</script>

<template>
  <UFormField
    label="Nazwa części"
    required
  >
    <UInput
      v-model="part.name"
      aria-required="true"
      class="w-full"
    />
  </UFormField>
  <UFormField label="Numer katalogowy">
    <UInput
      :model-value="part.catalog_number ?? ''"
      class="w-full"
      @update:model-value="part.catalog_number = $event ?? null"
    />
  </UFormField>
  <UFormField label="Hurtownia">
    <UInputMenu
      ref="supplierMenu"
      v-model:search-term="supplierSearchTerm"
      :model-value="part.supplier ?? ''"
      mode="autocomplete"
      :items="suppliers"
      class="w-full"
      @update:model-value="part.supplier = $event ?? null"
    >
      <template #item-label="{ item }">
        <SearchMenuLabel :label="item" />
      </template>
    </UInputMenu>
  </UFormField>
  <UFormField label="Komentarz do części">
    <UTextarea
      :model-value="part.comment ?? ''"
      :rows="2"
      class="w-full"
      @update:model-value="part.comment = $event ?? null"
    />
  </UFormField>
</template>
