<script setup lang="ts">
/**
 * "Listeye ekle" on Branşlar > "Diğer" names (docs/admin-panel.md 3.9): add a name providers typed to the fixed list.
 * Step 1: either a new entry (category of the name's type, an optional parent branch which makes it a sub-branch, Turkish and English
 * names prefilled from the typed name, optional slug) or "link to an existing branch" (`targetBranchId` only). Step 2 (the confirm dialog with a note): says how many courses move.
 * Sends `POST /admin/custom-branches/promote`; errors are said in words. 409 BRANCH_EXISTS for an existing branch offers to switch
 * to linking onto it. A sub-branch sends no categoryId.
 */
import { computed, ref, watch } from 'vue'
import { adminApi } from '@/api/admin'
import type { AdminBranchTree, AdminCustomBranch, PromoteBranchRequest } from '@/api/adminTypes'
import { ApiError } from '@/api/client'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { adminErrorMessage } from '@/admin/errors'
import { t } from '@/i18n'

const props = defineProps<{ item: AdminCustomBranch; tree: AdminBranchTree }>()
const emit = defineEmits<{ done: [moved: number]; cancel: [] }>()

const P = computed(() => t.adminCatalog.branches.promote)
const categories = computed(() => props.tree.types.find((x) => x.type === props.item.type)?.categories ?? [])

const mode = ref<'new' | 'map'>('new')
const targetId = ref('')
const categoryId = ref('')
const parentId = ref('')
const nameTr = ref(props.item.name)
const nameEn = ref(props.item.name)
const slug = ref('')
const errors = ref<Record<string, string>>({})
const confirming = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

const allBranches = computed(() => categories.value.flatMap((c) => c.branches))
const existsId = ref<number | null>(null)
const parents = computed(() => categories.value.find((c) => String(c.id) === categoryId.value)?.branches ?? [])
watch(categoryId, () => {
  parentId.value = ''
})

function switchToMap(): void {
  mode.value = 'map'
  targetId.value = String(existsId.value)
  existsId.value = null
  confirming.value = false
  error.value = null
}

const targetName = computed(() => allBranches.value.find((b) => String(b.id) === targetId.value)?.nameTr ?? '')

function next(): void {
  const e: Record<string, string> = {}
  existsId.value = null
  if (mode.value === 'map') {
    if (!targetId.value) e.target = P.value.targetRequired
  } else {
    if (!categoryId.value) e.category = P.value.categoryRequired
    if (!nameTr.value.trim()) e.nameTr = P.value.required
    if (!nameEn.value.trim()) e.nameEn = P.value.required
  }
  errors.value = e
  error.value = null
  if (Object.keys(e).length === 0) confirming.value = true
}

async function confirm(note: string): Promise<void> {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    const base = { type: props.item.type, name: props.item.name, ...(note ? { note } : {}) }
    const body: PromoteBranchRequest =
      mode.value === 'map'
        ? { ...base, targetBranchId: Number(targetId.value) }
        : {
            ...base,
            ...(parentId.value ? { parentBranchId: Number(parentId.value) } : { categoryId: Number(categoryId.value) }),
            nameTr: nameTr.value.trim(),
            nameEn: nameEn.value.trim(),
            ...(slug.value.trim() ? { slug: slug.value.trim() } : {}),
          }
    const r = await adminApi.promoteCustomBranch(body)
    emit('done', r.movedCourses)
  } catch (e) {
    if (e instanceof ApiError && e.code === 'BRANCH_EXISTS' && e.details?.existingKind === 'BRANCH' && typeof e.details.existingId === 'number') {
      existsId.value = e.details.existingId
      confirming.value = false
    }
    error.value = e instanceof ApiError && P.value.errors[e.code] ? P.value.errors[e.code] : adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="promote" novalidate :aria-label="P.title" data-test="promote-form" @submit.prevent="next">
    <h3>{{ P.title }}</h3>
    <div class="surface">
      <p class="muted">{{ P.intro(item.name, item.courseCount) }}</p>
      <div class="chips" role="group" :aria-label="P.title">
        <button type="button" class="chip" :aria-pressed="mode === 'new'" data-test="mode-new" @click="mode = 'new'">{{ P.modeNew }}</button>
        <button type="button" class="chip" :aria-pressed="mode === 'map'" data-test="mode-map" @click="mode = 'map'">{{ P.modeMap }}</button>
      </div>
      <template v-if="mode === 'map'">
        <FormField :label="P.target" :error="errors.target" v-slot="f">
          <select :id="f.id" v-model="targetId" data-test="promote-target" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <optgroup v-for="c in categories" :key="c.id" :label="c.nameTr">
              <option v-for="b in c.branches" :key="b.id" :value="String(b.id)">{{ b.nameTr }}</option>
            </optgroup>
          </select>
        </FormField>
      </template>
      <template v-else>
      <FormField :label="P.category" :error="errors.category" width="short" v-slot="f">
        <select :id="f.id" v-model="categoryId" data-test="promote-category" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
          <option value="">{{ t.provider.choose }}</option>
          <option v-for="c in categories" :key="c.id" :value="String(c.id)">{{ c.nameTr }}</option>
        </select>
      </FormField>
      <p v-if="categories.length === 0" class="muted">{{ P.noCategories }}</p>
      <FormField :label="P.parent" optional width="short" v-slot="f">
        <select :id="f.id" v-model="parentId" data-test="promote-parent" :disabled="!categoryId">
          <option value="">{{ P.parentNone }}</option>
          <option v-for="b in parents" :key="b.id" :value="String(b.id)">{{ b.nameTr }}</option>
        </select>
      </FormField>
      <p class="muted">{{ P.parentHint }}</p>
      <FormField :label="P.nameTr" :error="errors.nameTr" v-slot="f">
        <input :id="f.id" v-model="nameTr" type="text" maxlength="150" data-test="promote-name-tr" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="P.nameEn" :error="errors.nameEn" v-slot="f">
        <input :id="f.id" v-model="nameEn" type="text" maxlength="150" data-test="promote-name-en" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="P.slug" optional v-slot="f">
        <input :id="f.id" v-model="slug" type="text" maxlength="150" autocomplete="off" data-test="promote-slug" :aria-describedby="f.describedby" />
        <p class="muted">{{ P.slugHint }}</p>
      </FormField>
      </template>
      <div class="btn-row">
        <button type="submit" class="btn" data-test="promote-next">{{ P.next }}</button>
        <button type="button" class="btn quiet" @click="emit('cancel')">{{ P.cancel }}</button>
      </div>
    </div>
  </form>

  <AdminActionDialog
    :open="confirming"
    :title="P.confirmTitle"
    :text="mode === 'map' ? P.confirmMap(item.courseCount, targetName) : P.confirmText(item.courseCount, parentId ? P.kindSub : P.kindBranch, nameTr.trim())"
    :confirm-label="busy ? P.working : P.confirm"
    :busy="busy"
    :undoable="false"
    :error="error"
    @confirm="confirm"
    @cancel="confirming = false"
  />
  <PageMessage v-if="!confirming" kind="error" :message="error" />
  <p v-if="existsId !== null && !confirming" class="muted" data-test="exists-switch">
    {{ P.existsSwitch }}
    <button type="button" class="btn secondary small" data-test="switch-map" @click="switchToMap">{{ P.existsSwitchButton }}</button>
  </p>
</template>

<style scoped>
.promote { max-width: var(--w-form); margin: var(--s3) 0; }
.promote > .surface { padding: var(--s4); }
.promote h3 { margin-top: 0; }
</style>
