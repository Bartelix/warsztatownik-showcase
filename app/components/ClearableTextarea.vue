<script setup lang="ts">
const model = defineModel<string>()
const field = useTemplateRef<{ textareaRef?: HTMLTextAreaElement }>('field')
</script>

<template>
  <UTextarea
    ref="field"
    v-model="model"
    class="clearable-field"
    :ui="{ trailing: 'items-start pt-0.5' }"
  >
    <template #trailing>
      <ClearFieldButton
        v-if="model"
        :input="field?.textareaRef"
      />
    </template>
  </UTextarea>
</template>
