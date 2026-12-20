<script setup lang="ts">
/**
 * Branch picker (API doc 14, doc 16): one list of the type's branches grouped by category, "Diğer" to type a name,
 * and the chosen branch's sub-branches as checkboxes (at most 10, only with a listed branch).
 */
import { computed, ref, watch } from 'vue'
import { referenceApi } from '@/api/reference'
import type { Branch, BranchCategory } from '@/api/types'
import FormField from '@/components/ui/FormField.vue'
import { lang, t } from '@/i18n'
import { changeBranch, LIMITS } from '@/panel/courseForm'
import type { CourseErrors, CourseForm } from '@/panel/courseForm'

const props = defineProps<{ form: CourseForm; errors: CourseErrors }>()

const categories = ref<BranchCategory[]>([])
const branches = ref<Branch[]>([])
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
let token = 0

async function load(): Promise<void> {
  const type = props.form.type
  const mine = ++token
  if (!type) {
    status.value = 'idle'
    categories.value = []
    branches.value = []
    return
  }
  status.value = 'loading'
  try {
    const [c, b] = await Promise.all([referenceApi.branchCategories(type), referenceApi.branches(type)])
    if (mine !== token) return
    categories.value = [...c].sort((x, y) => x.sortOrder - y.sortOrder)
    branches.value = b
    status.value = 'ready'
  } catch {
    if (mine !== token) return
    status.value = 'error'
  }
}
watch(() => props.form.type, load, { immediate: true })

const name = (x: { nameTr: string; nameEn: string }) => (lang.value === 'en' ? x.nameEn : x.nameTr)

/** Categories that have at least one branch, each with its branches. */
const groups = computed(() =>
  categories.value
    .map((c) => ({ category: c, items: branches.value.filter((b) => b.categoryId === c.id) }))
    .filter((g) => g.items.length > 0),
)
const chosen = computed(() => branches.value.find((b) => String(b.id) === props.form.branch) ?? null)

function toggleSub(id: number, on: boolean): void {
  props.form.subBranchIds = on ? [...props.form.subBranchIds, id] : props.form.subBranchIds.filter((x) => x !== id)
}
</script>

<template>
  <p v-if="!form.type" class="muted">{{ t.courses.branchFirst }}</p>
  <p v-else-if="status === 'loading'" class="muted">{{ t.courses.branchLoading }}</p>
  <p v-else-if="status === 'error'" class="field-error" role="alert">{{ t.courses.branchLoadFailed }}</p>
  <template v-else>
    <FormField :label="t.courses.branch" :error="errors.branch" width="short" v-slot="f">
      <select
        :id="f.id"
        :value="form.branch"
        :aria-describedby="f.describedby"
        :aria-invalid="f.invalid"
        @change="changeBranch(form, ($event.target as HTMLSelectElement).value)"
      >
        <option value="">{{ t.provider.choose }}</option>
        <optgroup v-for="g in groups" :key="g.category.id" :label="name(g.category)">
          <option v-for="b in g.items" :key="b.id" :value="String(b.id)">{{ name(b) }}</option>
        </optgroup>
        <option value="OTHER">{{ t.courses.branchOther }}</option>
      </select>
    </FormField>

    <FormField v-if="form.branch === 'OTHER'" :label="t.courses.customBranch" :error="errors.customBranchName" v-slot="f">
      <input
        :id="f.id"
        v-model="form.customBranchName"
        type="text"
        :maxlength="LIMITS.customBranch"
        :aria-describedby="f.describedby"
        :aria-invalid="f.invalid"
      />
    </FormField>

    <fieldset v-if="chosen && chosen.subBranches.length" class="group" tabindex="-1" :aria-invalid="errors.subBranchIds ? 'true' : undefined">
      <legend>{{ t.courses.subBranches }}</legend>
      <p class="muted">{{ t.courses.subBranchesHint }}</p>
      <div class="chips">
        <label v-for="s in chosen.subBranches" :key="s.id" class="chip">
          <input
            type="checkbox"
            :checked="form.subBranchIds.includes(s.id)"
            :disabled="!form.subBranchIds.includes(s.id) && form.subBranchIds.length >= LIMITS.subBranches"
            @change="toggleSub(s.id, ($event.target as HTMLInputElement).checked)"
          />
          <span>{{ name(s) }}</span>
        </label>
      </div>
      <p v-if="errors.subBranchIds" class="field-error" role="alert">{{ errors.subBranchIds }}</p>
    </fieldset>
  </template>
</template>

<style scoped>
.group { border: 0; background: var(--inset-bg); border-radius: var(--card-radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.group legend { font-weight: var(--fw-label); padding: 0; float: left; width: 100%; margin-bottom: var(--s2); }
.group legend + * { clear: both; }
.group p { margin: 0 0 var(--s2); }
.chips .chip { position: relative; }
.field-error { color: var(--d3-saved); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
