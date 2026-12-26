<script setup lang="ts">
import type { ReminderWithVehicle } from '~/composables/useReminders'

defineProps<{
  reminder: ReminderWithVehicle
  showPhone?: boolean
  standaloneTo?: string
}>()

const emit = defineEmits<{
  edit: []
  complete: []
  cancel: []
  delete: []
}>()
</script>

<template>
  <li class="relative isolate flex items-start justify-between gap-2 p-2.5">
    <div class="min-w-0 flex-1 wrap-anywhere">
      <slot>
        <p
          class="font-medium"
          :class="{ 'text-error': isReminderDue(reminder, reminder.vehicle?.current_mileage) }"
        >
          {{ reminderDueSummary(reminder) }}
        </p>
        <p class="mt-0.5">
          <NuxtLink
            v-if="reminder.vehicle || standaloneTo"
            :to="reminder.vehicle ? `/auta/${reminder.vehicle.id}` : standaloneTo"
            class="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"
          >
            {{ reminder.reminder_type }}
          </NuxtLink>
          <template v-else>
            {{ reminder.reminder_type }}
          </template>
        </p>
        <div
          v-if="reminder.vehicle"
          class="mt-0.5 text-sm text-muted"
        >
          <span class="block sm:inline">
            {{ [reminder.vehicle.make, reminder.vehicle.model].filter(Boolean).join(' ') }}
          </span>
          <span class="hidden sm:inline"> · </span>
          <NuxtLink
            :to="`/klienci/${reminder.vehicle.client.id}`"
            class="relative z-10 block w-fit text-primary sm:inline"
          >
            {{ reminder.vehicle.client.full_name }}
            <UIcon
              name="i-lucide-square-arrow-out-up-right"
              class="inline-block size-3.5 -translate-y-[2px] align-middle"
              aria-hidden="true"
            />
          </NuxtLink>
        </div>
        <p
          v-if="showPhone && reminder.vehicle?.client.phone"
          class="mt-0.5 text-sm text-muted"
        >
          Tel. <ClientPhoneNumber
            :phone="reminder.vehicle.client.phone"
            class="[a&]:relative [a&]:z-10"
          />
        </p>
        <p
          v-if="reminder.note"
          class="mt-0.5 text-sm text-muted"
        >
          {{ reminder.note }}
        </p>
      </slot>
    </div>

    <div
      class="pointer-events-none relative z-10 flex shrink-0 gap-1.5 *:pointer-events-auto sm:gap-2"
      role="group"
      aria-label="Akcje przypomnienia"
    >
      <UButton
        icon="i-lucide-pencil"
        aria-label="Edytuj przypomnienie"
        title="Edytuj przypomnienie"
        color="neutral"
        variant="subtle"
        class="size-11 justify-center"
        @click="emit('edit')"
      />
      <UButton
        icon="i-lucide-check"
        aria-label="Oznacz jako zrealizowane"
        title="Oznacz jako zrealizowane"
        color="success"
        variant="subtle"
        class="size-11 justify-center"
        @click="emit('complete')"
      />
      <UButton
        icon="i-lucide-ban"
        aria-label="Anuluj przypomnienie"
        title="Anuluj przypomnienie"
        color="neutral"
        variant="subtle"
        class="size-11 justify-center"
        @click="emit('cancel')"
      />
      <UButton
        icon="i-lucide-trash-2"
        aria-label="Usuń przypomnienie"
        title="Usuń przypomnienie"
        color="error"
        variant="subtle"
        class="size-11 justify-center"
        @click="emit('delete')"
      />
    </div>
  </li>
</template>
