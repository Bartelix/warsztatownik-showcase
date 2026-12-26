<script setup lang="ts">
const props = withDefaults(defineProps<{
  input?: HTMLInputElement | HTMLTextAreaElement
  inputId?: string
  label?: string
}>(), { label: 'Wyczyść pole' })

const emit = defineEmits<{ clear: [] }>()

function clear() {
  const input = props.input ?? (props.inputId ? document.getElementById(props.inputId) : null)
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
    if (input.disabled || input.readOnly) return

    input.focus()
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }
  emit('clear')
}
</script>

<template>
  <UButton
    type="button"
    color="neutral"
    variant="ghost"
    size="sm"
    icon="i-lucide-x"
    :aria-label="label"
    :title="label"
    class="clear-field-button min-h-8 min-w-8 justify-center rounded-lg bg-clip-content p-1"
    @mousedown.prevent
    @click.stop="clear"
  />
</template>
