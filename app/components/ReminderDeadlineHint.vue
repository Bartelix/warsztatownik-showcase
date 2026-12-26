<script setup lang="ts">
import { REMINDER_DUE_SOON_DAYS } from '~/utils/reminders'

defineProps<{
  dueDate: string
  dueMileage: number | null
  standalone: boolean
}>()
</script>

<template>
  <p
    v-if="dueDate && (standalone || dueMileage == null)"
    class="text-sm text-muted"
  >
    Przypomnienie pojawi się na pulpicie {{ REMINDER_DUE_SOON_DAYS }} dni przed wybraną datą.
    Będzie widoczne także w dniu terminu i po nim, dopóki będzie aktywne.
  </p>
  <p
    v-else-if="!standalone"
    class="text-sm text-muted"
  >
    Jeśli ustawisz datę i przebieg, przypomnienie pojawi się na pulpicie
    {{ REMINDER_DUE_SOON_DAYS }} dni przed wybraną datą albo po osiągnięciu wskazanego przebiegu,
    zależnie od tego, co nastąpi wcześniej.
  </p>
</template>
