<script setup lang="ts">
import type { ClientInput } from '~/composables/useClients'

definePageMeta({ layout: 'default' })

const { create } = useClients()

const loading = ref(false)
const errorMessage = ref('')
const clientForm = useTemplateRef('clientForm')
const { saved, leaveOpen, finishLeaveConfirmation } = useUnsavedChangesGuard(
  () => clientForm.value?.hasChanges,
  loading
)

async function onSubmit(payload: ClientInput) {
  if (loading.value) return

  errorMessage.value = ''
  loading.value = true

  try {
    const client = await create(payload)
    saved.value = true
    await refreshNuxtData('clients-list')
    await navigateTo({ path: `/klienci/${client.id}`, query: { z: 'listy-klientow' } }, { replace: true })
  } catch {
    errorMessage.value = 'Nie udało się zapisać klienta. Spróbuj ponownie.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UContainer class="max-w-md py-6">
    <UButton
      to="/klienci"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      class="mb-4"
      :disabled="loading"
    >
      Klienci
    </UButton>

    <h1 class="mb-6 text-2xl font-bold">
      Nowy klient
    </h1>

    <ClientForm
      ref="clientForm"
      :loading="loading"
      submit-label="Dodaj klienta"
      @submit="onSubmit"
    />

    <UAlert
      v-if="errorMessage"
      class="mt-4"
      color="error"
      icon="i-lucide-triangle-alert"
      :title="errorMessage"
    />

    <ConfirmDeleteModal
      v-model:open="leaveOpen"
      title="Porzucić nowego klienta?"
      description="Opuszczenie formularza spowoduje utratę wpisanych danych."
      confirm-label="Porzuć zmiany"
      @confirm="finishLeaveConfirmation(true)"
    />
  </UContainer>
</template>
