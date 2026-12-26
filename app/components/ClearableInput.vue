<script setup lang="ts">
import type { InputHTMLAttributes } from 'vue'

defineProps<{ type?: InputHTMLAttributes['type'] }>()

const model = defineModel<string | number>()
const field = useTemplateRef<{ inputRef?: HTMLInputElement }>('field')
</script>

<template>
  <UInput
    ref="field"
    v-model="model"
    :type="type"
    class="clearable-field"
    :class="{ 'clearable-search': type === 'search' }"
  >
    <template #trailing>
      <ClearFieldButton
        v-if="model != null && model !== ''"
        :input="field?.inputRef"
      />
      <slot name="trailing" />
    </template>
  </UInput>
</template>
