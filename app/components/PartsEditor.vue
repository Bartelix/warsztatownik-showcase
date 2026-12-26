<script setup lang="ts">
import type { RepairPartInput } from '~/composables/useRepairs'
import { normalizePart } from '~/utils/repairParts'

type PartItem = RepairPartInput & { id: string }

const props = defineProps<{
  repairId?: string
  parts?: PartItem[]
}>()

const emit = defineEmits<{
  change: []
}>()

const { addPart, updatePart, removePart, listSuppliers } = useRepairs()
const { activeWorkshopId } = useWorkshops()
const { scheduleDelete } = useUndoableDelete()

const supplierKey = computed(() => `repair-part-suppliers-${activeWorkshopId.value}`)
const { data: supplierSuggestions } = useLazyAsyncData(supplierKey, listSuppliers)

/** Hides a part the moment its delete is confirmed, without waiting for the undo window to pass. */
const pendingRemoveIds = ref(new Set<string>())
const draftParts = ref<PartItem[]>([])
const visibleParts = computed(() => (props.parts ?? draftParts.value).filter(part => !pendingRemoveIds.value.has(part.id)))
let nextDraftId = 0

function emptyPart(): RepairPartInput {
  return { name: '', catalog_number: null, supplier: null, comment: null }
}

const addForm = ref(emptyPart())
const addLoading = ref(false)
const addError = ref('')

async function onAdd() {
  if (!addForm.value.name.trim() || addLoading.value) return

  addError.value = ''
  if (!props.repairId) {
    draftParts.value.push({ ...addForm.value, id: String(++nextDraftId) })
    addForm.value = emptyPart()
    return
  }

  addLoading.value = true

  try {
    await addPart(props.repairId, addForm.value)
    addForm.value = emptyPart()
    emit('change')
  } catch {
    addError.value = 'Nie udało się dodać części. Spróbuj ponownie.'
  } finally {
    addLoading.value = false
  }
}

const editingId = ref<string | null>(null)
const editForm = ref(emptyPart())
const editLoading = ref(false)
const editError = ref('')
const normalizedEditForm = computed(() => normalizePart(editForm.value))

const partFields = [
  { key: 'name', label: 'Nazwa części' },
  { key: 'catalog_number', label: 'Numer katalogowy' },
  { key: 'supplier', label: 'Hurtownia' },
  { key: 'comment', label: 'Komentarz' }
] as const

function displayedPartFields(part: PartItem) {
  const isEditing = editingId.value === part.id
  const original = isEditing ? normalizePart(part) : part
  const draft = isEditing ? normalizedEditForm.value : original

  return partFields.map(({ key, label }) => ({
    key,
    label,
    before: part[key],
    after: draft[key],
    changed: original[key] !== draft[key],
    showSeparator: key === 'supplier' && (part.catalog_number || original.catalog_number !== draft.catalog_number)
  })).filter(field => field.before || field.changed)
}

function startEdit(part: PartItem) {
  editingId.value = part.id
  editForm.value = {
    name: part.name,
    catalog_number: part.catalog_number,
    supplier: part.supplier,
    comment: part.comment
  }
  editError.value = ''
}

function cancelEdit() {
  editingId.value = null
}

async function onSaveEdit(id: string) {
  if (!editForm.value.name.trim() || editLoading.value) return

  editError.value = ''
  if (!props.repairId) {
    draftParts.value = draftParts.value.map(part => part.id === id ? { ...editForm.value, id } : part)
    cancelEdit()
    return
  }

  editLoading.value = true

  try {
    await updatePart(id, editForm.value)
    cancelEdit()
    emit('change')
  } catch {
    editError.value = 'Nie udało się zapisać zmian. Spróbuj ponownie.'
  } finally {
    editLoading.value = false
  }
}

const removeOpen = ref(false)
const removingId = ref<string | null>(null)

function confirmRemove(id: string) {
  removingId.value = id
  removeOpen.value = true
}

function onRemove() {
  if (!removingId.value) return
  const id = removingId.value

  removeOpen.value = false
  if (!props.repairId) {
    draftParts.value = draftParts.value.filter(part => part.id !== id)
    return
  }

  pendingRemoveIds.value.add(id)

  scheduleDelete({
    message: 'Część zostanie usunięta.',
    onCommit: async () => {
      await removePart(id)
      pendingRemoveIds.value.delete(id)
      emit('change')
    },
    onCancel: () => pendingRemoveIds.value.delete(id)
  })
}

function hasPartDetails(part: RepairPartInput): boolean {
  return Boolean(part.name.trim() || part.catalog_number?.trim() || part.supplier?.trim() || part.comment?.trim())
}

const hasDraftChanges = computed(() => draftParts.value.length > 0 || hasPartDetails(addForm.value))

function collectDraftParts(): RepairPartInput[] | null {
  const parts: RepairPartInput[] = draftParts.value.map(part => part.id === editingId.value ? editForm.value : part)
  if (hasPartDetails(addForm.value)) {
    parts.push(addForm.value)
  }
  return parts.every(part => part.name.trim()) ? parts : null
}

defineExpose({ collectDraftParts, hasDraftChanges })
</script>

<template>
  <div>
    <p
      v-if="!visibleParts.length"
      class="text-muted"
    >
      Brak wypisanych części.
    </p>

    <ul
      v-else
      class="record-list mb-4"
    >
      <li
        v-for="part in visibleParts"
        :key="part.id"
        class="px-2.5 py-2"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 wrap-break-word">
            <template
              v-for="field in displayedPartFields(part)"
              :key="field.key"
            >
              <span
                v-if="field.showSeparator"
                class="text-sm text-muted"
                aria-hidden="true"
              > · </span>
              <span
                :class="{
                  'block font-medium': field.key === 'name',
                  'text-sm text-muted': field.key !== 'name',
                  'block whitespace-pre-wrap': field.key === 'comment'
                }"
              >
                <template v-if="field.changed">
                  <span class="sr-only">{{ field.label }}: </span>
                  <template v-if="field.before">
                    <s :class="{ 'text-error': !field.after }">{{ field.before }}</s>
                    <template v-if="field.after">
                      <span aria-hidden="true"> → </span>
                      <span class="sr-only">zmiana na </span>
                    </template>
                    <span
                      v-else
                      class="sr-only"
                    > (usunięto)</span>
                  </template>
                  <span
                    v-if="field.after"
                    class="text-primary"
                  >{{ field.after }}</span>
                </template>
                <template v-else>{{ field.before }}</template>
              </span>
            </template>
          </div>

          <div
            v-if="editingId !== part.id"
            class="flex shrink-0 gap-1"
          >
            <UButton
              icon="i-lucide-pencil"
              color="neutral"
              variant="ghost"
              size="sm"
              type="button"
              aria-label="Edytuj część"
              :disabled="editLoading"
              @click="startEdit(part)"
            />
            <UButton
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              size="sm"
              type="button"
              aria-label="Usuń część"
              @click="confirmRemove(part.id)"
            />
          </div>
        </div>

        <div
          v-if="editingId === part.id"
          class="mt-3 space-y-2 rounded-lg border border-default p-3"
        >
          <RepairPartFields
            v-model="editForm"
            :suppliers="supplierSuggestions ?? []"
          />

          <UAlert
            v-if="editError"
            color="error"
            icon="i-lucide-triangle-alert"
            :title="editError"
          />

          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              type="button"
              :disabled="editLoading"
              @click="cancelEdit"
            >
              Anuluj
            </UButton>
            <UButton
              size="sm"
              type="button"
              :loading="editLoading"
              :disabled="!editForm.name.trim()"
              @click="onSaveEdit(part.id)"
            >
              Zapisz
            </UButton>
          </div>
        </div>
      </li>
    </ul>

    <div class="space-y-2 rounded-lg border border-default p-3">
      <RepairPartFields
        v-model="addForm"
        :suppliers="supplierSuggestions ?? []"
      />

      <UAlert
        v-if="addError"
        color="error"
        icon="i-lucide-triangle-alert"
        :title="addError"
      />

      <UButton
        icon="i-lucide-plus"
        type="button"
        :loading="addLoading"
        :disabled="!addForm.name.trim()"
        block
        @click="onAdd"
      >
        Dodaj część
      </UButton>
    </div>

    <ConfirmDeleteModal
      v-model:open="removeOpen"
      title="Usunąć część?"
      :description="repairId ? undefined : 'Część zostanie usunięta z formularza.'"
      @confirm="onRemove"
    />
  </div>
</template>
