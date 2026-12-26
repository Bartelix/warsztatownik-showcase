<script setup lang="ts">
import type { AuthFormField } from '@nuxt/ui'

type LoginData = { email: string, password: string }

definePageMeta({ layout: 'auth' })

const supabase = useSupabaseClient()

const loading = ref(false)
const errorMessage = ref('')
const showPassword = ref(false)
const passwordId = useId()

const fields: AuthFormField[] = [
  {
    name: 'email',
    type: 'text',
    label: 'E-mail',
    required: true
  },
  {
    name: 'password',
    type: 'password',
    label: 'Hasło',
    required: true
  }
]

// AuthForm passes its state to dynamic field slots, whose types also cover label slots.
function fieldState(slot: unknown) {
  return (slot as { state: Partial<LoginData> }).state
}

function validate(state: Record<string, unknown>) {
  const errors = []
  if (!state.email) errors.push({ name: 'email', message: 'Podaj adres e-mail' })
  if (!state.password) errors.push({ name: 'password', message: 'Podaj hasło' })
  return errors
}

async function onSubmit(event: { data: LoginData }) {
  errorMessage.value = ''
  loading.value = true

  const { error } = await supabase.auth.signInWithPassword({
    email: event.data.email,
    password: event.data.password
  })

  loading.value = false

  if (error) {
    errorMessage.value = 'Nieprawidłowy e-mail lub hasło.'
    return
  }

  await navigateTo('/')
}
</script>

<template>
  <UCard class="w-full max-w-sm">
    <UAuthForm
      :fields="fields"
      :validate="validate"
      :loading="loading"
      icon="i-lucide-wrench"
      title="Warsztatownik"
      description="Zaloguj się, żeby zobaczyć pulpit."
      :submit="{ label: 'Zaloguj się' }"
      @submit="onSubmit"
    >
      <template #email-field="slot">
        <ClearableInput
          v-model="fieldState(slot).email"
          placeholder="ty@przyklad.pl"
          autocomplete="email"
          :disabled="loading"
          required
          class="w-full"
        />
      </template>

      <template #password-field="slot">
        <ClearableInput
          :id="passwordId"
          v-model="fieldState(slot).password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="Hasło"
          autocomplete="current-password"
          :disabled="loading"
          required
          class="w-full [--clearable-field-end-padding:4.75rem]"
        >
          <template #trailing>
            <UButton
              type="button"
              color="neutral"
              variant="link"
              size="sm"
              :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
              :aria-label="showPassword ? 'Ukryj hasło' : 'Pokaż hasło'"
              :aria-pressed="showPassword"
              :aria-controls="passwordId"
              :disabled="loading"
              @click="showPassword = !showPassword"
            />
          </template>
        </ClearableInput>
      </template>
    </UAuthForm>

    <UAlert
      v-if="errorMessage"
      class="mt-4"
      color="error"
      icon="i-lucide-triangle-alert"
      :title="errorMessage"
    />
  </UCard>
</template>
