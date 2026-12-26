<script setup lang="ts">
const props = defineProps<{
  pageSize: number
  total: number
  disabled?: boolean
  scrollTarget?: HTMLElement | null
}>()

const page = defineModel<number>({ required: true })
const pageCount = computed(() => Math.ceil(props.total / props.pageSize))
const lastRecord = computed(() => Math.min(page.value * props.pageSize, props.total))
const jumpOpen = ref(false)
const targetPage = ref('')
const jumpPopoverContent = { 'aria-label': 'Przejdź do strony', 'onCloseAutoFocus': onJumpCloseAutoFocus }
let jumping = false

function onJumpOpenChange(open: boolean) {
  jumpOpen.value = open
  if (open) {
    targetPage.value = ''
    jumping = false
  }
}

function onJumpCloseAutoFocus(event: Event) {
  if (jumping) event.preventDefault()
}

function jumpToPage() {
  const nextPage = Number(targetPage.value)
  if (props.disabled || !Number.isInteger(nextPage) || nextPage < 1 || nextPage > pageCount.value) return

  jumping = nextPage !== page.value
  jumpOpen.value = false
  if (jumping) goToPage(nextPage)
}

function goToPage(nextPage: number) {
  page.value = nextPage
  if (props.scrollTarget) {
    props.scrollTarget.scrollIntoView({ block: 'start' })
  } else {
    window.scrollTo({ top: 0 })
  }
}
</script>

<template>
  <nav
    v-if="total > 0"
    aria-label="Stronicowanie listy"
    class="mt-4 flex items-center gap-2"
    :class="pageCount > 1 ? 'justify-between' : 'justify-center'"
  >
    <UButton
      v-if="pageCount > 1"
      aria-label="Poprzednia strona"
      icon="i-lucide-chevron-left"
      color="neutral"
      variant="outline"
      class="size-11 justify-center"
      :disabled="disabled || page <= 1"
      @click="goToPage(page - 1)"
    />
    <div class="text-center text-sm text-muted tabular-nums">
      <UPopover
        v-if="pageCount > 1"
        :open="jumpOpen"
        :content="jumpPopoverContent"
        :ui="{ content: 'p-3' }"
        @update:open="onJumpOpenChange"
      >
        <UButton
          color="neutral"
          variant="ghost"
          trailing-icon="i-lucide-chevron-down"
          :aria-label="`Strona ${page} z ${pageCount}. Wybierz stronę`"
          :disabled="disabled"
          class="min-h-11"
        >
          Strona {{ page }} z {{ pageCount }}
        </UButton>

        <template #content>
          <form
            class="flex items-end gap-2"
            @submit.prevent="jumpToPage"
          >
            <UFormField label="Numer strony">
              <ClearableInput
                :model-value="targetPage"
                type="number"
                inputmode="numeric"
                :min="1"
                :max="pageCount"
                required
                class="w-24"
                :ui="{ base: '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none' }"
                @update:model-value="targetPage = String($event)"
              />
            </UFormField>
            <UButton
              type="submit"
              :disabled="disabled"
            >
              Przejdź
            </UButton>
          </form>
        </template>
      </UPopover>
      <p :class="pageCount > 1 ? 'text-xs' : undefined">
        <span class="sr-only">Pozycja </span>
        {{ lastRecord }} z {{ total }}
      </p>
    </div>
    <UButton
      v-if="pageCount > 1"
      aria-label="Następna strona"
      icon="i-lucide-chevron-right"
      color="neutral"
      variant="outline"
      class="size-11 justify-center"
      :disabled="disabled || page >= pageCount"
      @click="goToPage(page + 1)"
    />
  </nav>
</template>
