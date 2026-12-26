<script setup lang="ts">
defineOptions({ inheritAttrs: false })
defineProps<{ placeholder?: string }>()

const model = defineModel<number | null>({ required: true })
const field = useTemplateRef<{ inputRef?: HTMLInputElement }>('field')
</script>

<template>
  <div class="clearable-field relative">
    <UInputNumber
      v-bind="$attrs"
      ref="field"
      v-model="model"
      class="peer w-full"
      :placeholder="placeholder ?? ' '"
      :increment="false"
      :decrement="false"
      :ui="{ base: '[&:not(:placeholder-shown)]:pe-10' }"
    />
    <ClearFieldButton
      :input="field?.inputRef"
      class="absolute end-0.5 top-1/2 -translate-y-1/2 peer-has-[input:is(:placeholder-shown,:disabled,[readonly])]:hidden"
      @clear="model = null"
    />
  </div>
</template>
