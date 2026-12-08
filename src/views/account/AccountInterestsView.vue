<script setup lang="ts">
/**
 * İlgi alanlarım (doc 17 "Branch interests"): the branches a USER account follows, as checkboxes grouped by course type.
 * PUT replaces the whole set. A provider manager gets a calm note and no API call (the API would answer 403).
 */
import { computed, onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { referenceApi } from '@/api/reference'
import type { Branch, CourseType } from '@/api/types'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useAccountContext } from '@/account/context'
import { MAX_INTERESTS, branchName, filterByName, sameSelection, sortByName, toggleInterest } from '@/account/interests'
import { session } from '@/auth/session'
import { errorMessage, lang, t } from '@/i18n'
import { COURSE_TYPES } from '@/panel/courseForm'

const ctx = useAccountContext()
const isUser = ctx.account.value?.accountType === 'USER'

const loaded = ref(false)
const loadError = ref<string | null>(null)
const branches = ref<Branch[]>([])
/** What the API holds now / what is ticked now. */
const saved = ref<number[]>([])
const selected = ref<number[]>([])
const query = ref('')
const limitHit = ref(false)
const busy = ref(false)

const changed = computed(() => !sameSelection(saved.value, selected.value))

/** The five course types in the app's order; a type with no branch (or none matching the search) is left out. */
const groups = computed(() =>
  COURSE_TYPES.map((type: CourseType) => ({
    type,
    items: filterByName(
      sortByName(branches.value.filter((b) => b.type === type), lang.value),
      query.value,
      lang.value,
    ),
  })).filter((g) => g.items.length > 0),
)

async function load(): Promise<void> {
  const id = session.state.accountId
  if (!id || !isUser) return
  loadError.value = null
  try {
    const [lists, mine] = await Promise.all([
      Promise.all(COURSE_TYPES.map((type: CourseType) => referenceApi.branches(type))),
      accountApi.branchInterests(id),
    ])
    branches.value = lists.flat()
    saved.value = mine.map((x) => x.id)
    // A saved branch that is no longer in the lists (deactivated later) can't be shown or unticked, and the API would refuse it
    // with UNKNOWN_BRANCH on every save: leave it out of the selection, so Kaydet clears it.
    const known = new Set(branches.value.map((b) => b.id))
    selected.value = saved.value.filter((x) => known.has(x))
    loaded.value = true
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}

function onToggle(id: number, e: Event): void {
  const box = e.target as HTMLInputElement
  const r = toggleInterest(selected.value, id, box.checked)
  if (r.blocked) {
    box.checked = false // the browser already ticked it; put it back
    limitHit.value = true
    return
  }
  limitHit.value = false
  selected.value = r.ids
}

async function submit(): Promise<void> {
  const id = session.state.accountId
  if (!id || busy.value || !changed.value) return
  ctx.notify(null)
  busy.value = true
  try {
    const list = await accountApi.setBranchInterests(id, selected.value)
    saved.value = list.map((x) => x.id)
    selected.value = [...saved.value]
    limitHit.value = false
    ctx.notify({ kind: 'success', text: t.account.interests.saved })
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section aria-labelledby="interests-title">
    <h2 id="interests-title">{{ t.account.interests.title }}</h2>

    <p v-if="!isUser" data-test="manager-note">{{ t.account.interests.managerOnly }}</p>

    <template v-else>
      <p>{{ t.account.interests.intro }}</p>
      <ErrorState v-if="loadError" :message="loadError" @retry="load" />
      <SkeletonRows v-else-if="!loaded" :rows="6" />
      <template v-else>
        <FormField :label="t.account.interests.filterLabel" v-slot="f">
          <input :id="f.id" v-model="query" type="search" autocomplete="off" maxlength="60"
            :aria-describedby="f.describedby" />
        </FormField>

        <form novalidate @submit.prevent="submit">
          <p class="count" data-test="count" aria-live="polite">
            {{ t.account.interests.count(selected.length, MAX_INTERESTS) }}
          </p>
          <p v-if="limitHit" class="limit" role="alert" data-test="limit">{{ t.account.interests.limit(MAX_INTERESTS) }}</p>

          <p v-if="branches.length === 0">{{ t.account.interests.empty }}</p>
          <p v-else-if="groups.length === 0" data-test="no-match">{{ t.account.interests.noMatch }}</p>

          <fieldset v-for="g in groups" :key="g.type" class="group" :data-test="`group-${g.type}`">
            <legend>{{ t.courses.types[g.type] }}</legend>
            <ul>
              <li v-for="b in g.items" :key="b.id">
                <label class="tick">
                  <input type="checkbox" :checked="selected.includes(b.id)" :value="b.id" @change="onToggle(b.id, $event)" />
                  <span>{{ branchName(b, lang) }}</span>
                </label>
              </li>
            </ul>
          </fieldset>

          <button class="btn" type="submit" :disabled="busy || !changed">
            {{ busy ? t.account.interests.saving : t.account.interests.save }}
          </button>
          <p v-if="!changed && !busy" class="muted unchanged" data-test="unchanged">{{ t.account.interests.unchanged }}</p>
        </form>
      </template>
    </template>
  </section>
</template>

<style scoped>
.count { margin: 0 0 var(--s2); font-weight: 600; }
.limit { margin: 0 0 var(--s3); color: var(--error); font-weight: 600; }
.group { border: 0; border-top: 1px solid var(--line); margin: 0 0 var(--s4); padding: var(--s3) 0 0; min-width: 0; }
.group legend { padding: 0; font-size: var(--fs-item); font-weight: 600; }
.group ul { list-style: none; margin: var(--s2) 0 0; padding: 0; }
.tick { display: flex; align-items: center; gap: var(--s3); min-height: var(--target); padding: var(--s1) 0; cursor: pointer; }
.tick input { flex: none; margin: 0; }
.tick span { overflow-wrap: anywhere; min-width: 0; }
.unchanged { margin: var(--s2) 0 0; }
</style>
