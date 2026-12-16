<script setup lang="ts">
const supabase = useSupabaseClient()
const { workshops, activeWorkshopId, workshopReady, switchingWorkshop, setActiveWorkshop } = useWorkshops()
const { isOnline } = useNetworkStatus()
const router = useRouter()
const toast = useToast()
const changingWorkshop = ref(false)

const workshopOptions = computed(() =>
  (workshops.value ?? []).map(workshop => ({ label: workshop.name, value: workshop.id }))
)

const navItems = [
  { label: 'Pulpit', icon: 'i-lucide-layout-dashboard', to: '/' },
  { label: 'Klienci', icon: 'i-lucide-users', to: '/klienci' },
  { label: 'Terminarz', icon: 'i-lucide-calendar-days', to: '/terminarz' },
  { label: 'Przypomnienia', icon: 'i-lucide-bell', to: '/przypomnienia' }
]

async function handleLogout() {
  await supabase.auth.signOut()
  await navigateTo('/logowanie')
}

async function handleWorkshopChange(workshopId: string) {
  if (changingWorkshop.value) return

  changingWorkshop.value = true
  try {
    if (await setActiveWorkshop(workshopId)) {
      await router.replace('/')
    }
  } catch {
    toast.add({ title: 'Nie udało się zmienić warsztatu', color: 'error' })
  } finally {
    changingWorkshop.value = false
  }
}

await workshopReady
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <p
      v-if="!isOnline"
      class="bg-error px-4 py-2 text-center text-sm font-medium text-inverted"
    >
      Brak połączenia z internetem
    </p>

    <header
      class="sticky top-0 z-10 flex items-center justify-between border-b border-default bg-default py-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]"
    >
      <NuxtLink
        to="/"
        aria-label="Warsztatownik"
      >
        <img
          src="/images/warsztatownik-icon.svg"
          alt=""
          class="size-8 rounded-md"
        >
      </NuxtLink>

      <div class="flex min-w-0 items-center gap-2">
        <USelect
          v-if="workshopOptions.length > 0"
          :model-value="activeWorkshopId ?? undefined"
          :items="workshopOptions"
          :disabled="workshopOptions.length === 1 || switchingWorkshop || changingWorkshop"
          :ui="{ base: 'w-auto max-w-32', content: 'w-auto min-w-(--reka-select-trigger-width)' }"
          @update:model-value="handleWorkshopChange"
        />

        <UButton
          to="/szukaj"
          color="neutral"
          variant="ghost"
          icon="i-lucide-search"
          aria-label="Szukaj"
        />

        <UColorModeSwitch />

        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-log-out"
          aria-label="Wyloguj"
          @click="handleLogout"
        />
      </div>
    </header>

    <main
      :inert="changingWorkshop"
      class="flex-1"
    >
      <slot />
    </main>

    <AppFooter />

    <nav
      class="sticky bottom-0 z-10 flex border-t border-default bg-default pb-[env(safe-area-inset-bottom)] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]"
    >
      <NuxtLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted"
        active-class="text-primary"
      >
        <UIcon
          :name="item.icon"
          class="size-5"
        />
        {{ item.label }}
      </NuxtLink>
    </nav>
  </div>
</template>
