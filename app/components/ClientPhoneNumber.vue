<script setup lang="ts">
import { formatPhone, phoneHref } from '~/utils/format'

const props = defineProps<{
  phone: string
}>()

const isMobile = ref(false)

onMounted(() => {
  const { userAgent, maxTouchPoints } = navigator
  // iPad Safari can identify itself as Macintosh when it requests desktop sites.
  isMobile.value = /Android|iPhone|iPad|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
})

const dialNumber = computed(() => phoneHref(props.phone))
const canCall = computed(() => isMobile.value && /\d/.test(dialNumber.value))
</script>

<template>
  <component
    :is="canCall ? 'a' : 'span'"
    :href="canCall ? `tel:${dialNumber}` : undefined"
    :class="{ 'text-primary underline': canCall }"
  >
    {{ formatPhone(phone) }}
  </component>
</template>
