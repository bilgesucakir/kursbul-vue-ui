<script setup lang="ts">
/**
 * İlgi alanlarım (doc 17 "Branch interests"): the branches a USER account follows, as checkboxes grouped by course type.
 * PUT replaces the whole set. A provider manager gets a calm note and no API call (the API would answer 403).
 * The chosen ones are shown first as one line of text with an "İlgi alanları ekle" button; the picker (search, counter, chips) opens
 * from that button and "Bitti" closes it again. A change that is not saved yet keeps its Kaydet button under the text.
 */
import { computed, onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { referenceApi } from '@/api/reference'
import type { Branch, CourseType } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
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
/** The big picker is closed until "İlgi alanları ekle" is pressed. */
const editing = ref(false)

const changed = computed(() => !sameSelection(saved.value, selected.value))

/** The chosen branches by name, as one comma separated line. */
const selectedText = computed(() =>
  sortByName(branches.value.filter((b) => selected.value.includes(b.id)), lang.value)
    .map((b) => branchName(b, lang.value))
    .join(', '),
)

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

/** Each group first shows this many chips; "+ Daha fazla" opens the rest (a ticked chip is always shown, a search shows every match). */
const FIRST_SHOWN = 10
const opened = ref<Set<CourseType>>(new Set())
function shown<T extends { id: number }>(type: CourseType, items: T[]): T[] {
  if (query.value.trim() !== '' || opened.value.has(type) || items.length <= FIRST_SHOWN) return items
  return items.filter((b, i) => i < FIRST_SHOWN || selected.value.includes(b.id))
}
function open(type: CourseType): void {
  opened.value = new Set([...opened.value, type])
}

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
    editing.value = false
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
  <section aria-labelledby="interests-title" class="interests">
    <h2 id="interests-title">{{ t.account.interests.title }}</h2>
    <div class="surface">

      <p v-if="!isUser" data-test="manager-note">{{ t.account.interests.managerOnly }}</p>

      <template v-else>
        <ErrorState v-if="loadError" :message="loadError" @retry="load" />
        <SkeletonRows v-else-if="!loaded" :rows="6" />
        <template v-else>
          <template v-if="!editing">
            <p v-if="selected.length" class="chosen" data-test="chosen">{{ selectedText }}</p>
            <p v-else class="chosen" data-test="none">{{ t.account.interests.none }}</p>
            <div class="btn-row">
              <button type="button" class="btn secondary" data-test="add" @click="editing = true"><AppIcon name="plus" />{{ t.account.interests.add }}</button>
              <button v-if="changed" type="button" class="btn" :disabled="busy" data-test="save-text" @click="submit">
                {{ busy ? t.account.interests.saving : t.account.interests.save }}
              </button>
            </div>
          </template>

          <template v-else>
          <FormField :label="t.account.interests.filterLabel" width="short" v-slot="f">
            <input :id="f.id" v-model="query" type="search" autocomplete="off" maxlength="60"
              :aria-describedby="f.describedby" />
          </FormField>

          <form novalidate @submit.prevent="submit">
            <p class="count" data-test="count" aria-live="polite">
              {{ t.account.interests.count(selected.length, MAX_INTERESTS) }}
            </p>
            <p v-if="limitHit" class="alert warning" role="alert" data-test="limit">{{ t.account.interests.limit(MAX_INTERESTS) }}</p>

            <p v-if="branches.length === 0">{{ t.account.interests.empty }}</p>
            <p v-else-if="groups.length === 0" data-test="no-match">{{ t.account.interests.noMatch }}</p>

            <fieldset v-for="g in groups" :key="g.type" :class="['group', `type-${g.type.toLowerCase()}`]" :data-test="`group-${g.type}`">
              <legend>{{ t.courses.types[g.type] }}</legend>
              <div class="chips">
                <label v-for="b in shown(g.type, g.items)" :key="b.id" class="chip">
                  <input type="checkbox" :checked="selected.includes(b.id)" :value="b.id" @change="onToggle(b.id, $event)" />
                  <span>{{ branchName(b, lang) }}</span>
                </label>
                <button v-if="shown(g.type, g.items).length < g.items.length" type="button" class="chip" data-test="more" @click="open(g.type)">{{ t.account.interests.more }}</button>
              </div>
            </fieldset>

            <div class="btn-row">
              <button class="btn" type="submit" :disabled="busy || !changed">
                {{ busy ? t.account.interests.saving : t.account.interests.save }}
              </button>
              <button type="button" class="btn quiet" data-test="done" @click="editing = false">{{ t.account.interests.done }}</button>
            </div>
          </form>
          </template>
        </template>
      </template>
    </div>
  </section>
</template>

<style scoped>
.chosen { margin: 0 0 var(--s4); }
.count { margin: 0 0 var(--s3); font-weight: var(--fw-label); }
.group { border: 0; margin: 0 0 var(--s5); padding: 0; min-width: 0; }
.group legend { display: flex; align-items: center; gap: var(--s2); padding: 0; margin-bottom: var(--s2); font-size: var(--fs-item); font-weight: 800; }
/* each course type keeps its colour as a dot before its name */
.group legend::before { content: ''; flex: none; width: var(--size-dot-s); height: var(--size-dot-s); border-radius: 50%; background: var(--c, var(--d3-action)); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
</style>
