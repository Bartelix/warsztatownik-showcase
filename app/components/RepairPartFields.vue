<script setup lang="ts">
import type { RepairPartInput } from '~/composables/useRepairs'

defineProps<{
  suppliers: string[]
}>()

const part = defineModel<RepairPartInput>({ required: true })
const supplierSearchTerm = ref('')
const supplierMenu = useTemplateRef<{ inputRef?: HTMLInputElement, viewportRef?: HTMLElement }>('supplierMenu')
useSearchResultMotion(supplierSearchTerm, computed(() => supplierMenu.value?.viewportRef))
</script>

<template>
  <UFormField
    label="Nazwa części"
    required
  >
    <ClearableInput
      v-model="part.name"
      aria-required="true"
      class="w-full"
    />
  </UFormField>
  <UFormField label="Numer katalogowy">
    <ClearableInput
      :model-value="part.catalog_number ?? ''"
      class="w-full"
      @update:model-value="part.catalog_number = String($event ?? '') || null"
    />
  </UFormField>
  <UFormField label="Hurtownia">
    <div class="relative">
      <UInputMenu
        ref="supplierMenu"
        v-model:search-term="supplierSearchTerm"
        :model-value="part.supplier ?? ''"
        mode="autocomplete"
        :items="suppliers"
        :ui="{ base: 'pe-18' }"
        class="w-full"
        @update:model-value="part.supplier = $event ?? null"
      >
        <template #item-label="{ item }">
          <SearchMenuLabel :label="item" />
        </template>
      </UInputMenu>
      <ClearFieldButton
        v-if="part.supplier || supplierSearchTerm"
        :input="supplierMenu?.inputRef"
        class="absolute end-8 top-1/2 -translate-y-1/2"
      />
    </div>
  </UFormField>
  <UFormField label="Komentarz do części">
    <ClearableTextarea
      :model-value="part.comment ?? ''"
      :rows="2"
      class="w-full"
      @update:model-value="part.comment = $event ?? null"
    />
  </UFormField>
</template>
