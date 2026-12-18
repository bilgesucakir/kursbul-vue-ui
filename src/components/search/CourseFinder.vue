<script setup lang="ts">
/**
 * "Kurs bulmama yardım et" (docs/tabs/course-finder.md, DESIGN.md section 10 "Pattern: Guided finder"): a button and a dialog that asks
 * a few questions, one per step, and lists the best matches. Every question can be skipped ("Fark etmez"). The step logic and the
 * filters the answers make are in `@/search/finder`; only filters the search API has are used. A native <dialog> opened with
 * showModal(): focus stays inside, Esc closes. A full-screen sheet on phones. Nothing here moves, so reduced motion needs no case.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { Branch, City, CourseCard, CourseType, District, LessonFormat } from '@/api/types'
import { branchName, sortByName } from '@/account/interests'
import CourseRow from '@/components/search/CourseRow.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { lang, t } from '@/i18n'
import { COURSE_TYPES, LESSON_FORMATS, serializeSearch } from '@/search/filters'
import {
  CHILD_AGES,
  FINDER_RESULTS,
  FINDER_STEPS,
  buildFilters,
  lowerFor,
  nextStep,
  parseAgeInput,
  previousStep,
  stepNumber,
  widen,
  widenOptions,
  withType,
  withWho,
} from '@/search/finder'
import type { FinderAnswers, FinderStep, FinderWho, Widen } from '@/search/finder'

const router = useRouter()
const dialog = ref<HTMLDialogElement | null>(null)
const heading = ref<HTMLElement | null>(null)
const isOpen = ref(false)

const step = ref<FinderStep | 'results'>('who')
/** Inside the interest step: first the kind of course, then (optionally) its branch. */
const picking = ref<'type' | 'branch'>('type')
const answers = ref<FinderAnswers>({})

// ---- Opening and closing ----
function open(): void {
  isOpen.value = true
  void nextTick(() => {
    const d = dialog.value
    if (d && !d.open) d.showModal()
    focusHeading()
  })
}
function close(): void {
  if (dialog.value?.open) dialog.value.close()
  isOpen.value = false
}
/** Esc and our own close both end here. */
function onClosed(): void {
  isOpen.value = false
}
/** A click on the dark area (the dialog itself, not its content) closes. */
function onBackdrop(e: MouseEvent): void {
  if (e.target === dialog.value) close()
}
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

function focusHeading(): void {
  void nextTick(() => heading.value?.focus())
}

// ---- Steps ----
const total = FINDER_STEPS.length
const number = computed(() => (step.value === 'results' ? total : stepNumber(step.value)))
const percent = computed(() => (step.value === 'results' ? 100 : Math.round((number.value / total) * 100)))
const showBack = computed(() => step.value !== 'who')

function goTo(next: FinderStep | 'results'): void {
  step.value = next
  picking.value = 'type'
  focusHeading()
}
function advance(): void {
  if (step.value === 'results') return
  goTo(nextStep(step.value) ?? 'results')
}
function back(): void {
  if (step.value === 'interest' && picking.value === 'branch') {
    picking.value = 'type'
    focusHeading()
    return
  }
  if (step.value === 'results') {
    goTo(FINDER_STEPS[FINDER_STEPS.length - 1]!)
    return
  }
  const prev = previousStep(step.value)
  if (prev) goTo(prev)
}
function skip(): void {
  const a = { ...answers.value }
  if (step.value === 'age') delete a.age
  else if (step.value === 'interest') {
    delete a.type
    delete a.branchId
  } else if (step.value === 'place') delete a.place
  else if (step.value === 'format') delete a.format
  answers.value = a
  advance()
}
function restart(): void {
  answers.value = {}
  goTo('who')
}

// ---- 1 Who ----
function pickWho(who: FinderWho): void {
  answers.value = withWho(answers.value, who)
  advance()
}

// ---- 2 Age ----
const ageText = ref('')
const ageError = ref(false)
function pickAge(age: number): void {
  answers.value = { ...answers.value, age }
  advance()
}
function submitAge(): void {
  const age = parseAgeInput(ageText.value, answers.value.who)
  if (age === undefined) {
    ageError.value = true
    return
  }
  ageError.value = false
  pickAge(age)
}
watch(ageText, () => (ageError.value = false))

// ---- 3 Interest ----
const branches = ref<Branch[]>([])
const branchesState = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const showAllBranches = ref(false)
const FEW_BRANCHES = 10
async function pickType(type: CourseType): Promise<void> {
  answers.value = withType(answers.value, type)
  picking.value = 'branch'
  showAllBranches.value = false
  branchesState.value = 'loading'
  branches.value = []
  focusHeading()
  try {
    const list = await referenceApi.branches(type)
    if (answers.value.type !== type) return
    // The featured branches first, each group in the alphabet of the language
    const sorted = sortByName(list, lang.value)
    branches.value = [...sorted.filter((b) => b.featured), ...sorted.filter((b) => !b.featured)]
    branchesState.value = 'ready'
  } catch {
    if (answers.value.type === type) branchesState.value = 'error'
  }
}
const shownBranches = computed(() => (showAllBranches.value ? branches.value : branches.value.slice(0, FEW_BRANCHES)))
function pickBranch(id: number | undefined): void {
  const a = { ...answers.value }
  if (id === undefined) delete a.branchId
  else a.branchId = id
  answers.value = a
  advance()
}
const typeLabel = (type: CourseType): string => t.courses.types[type] ?? type
/** The type in lower case inside a sentence ("Hangi spor branşı?"); Turkish lower-casing keeps İ / ı right */
const typeWord = (type: CourseType): string => lowerFor(typeLabel(type), lang.value)

// ---- 4 Place ----
const cities = ref<City[]>([])
const districts = ref<District[]>([])
const placesFailed = ref(false)
const locating = ref(false)
const locateError = ref<string | null>(null)
const cityId = computed(() => (answers.value.place?.kind === 'area' ? answers.value.place.cityId : undefined))
const districtId = computed(() => (answers.value.place?.kind === 'area' ? answers.value.place.districtId : undefined))

watch(isOpen, async (now) => {
  if (!now || cities.value.length > 0) return
  try {
    cities.value = await referenceApi.cities()
    placesFailed.value = false
  } catch {
    placesFailed.value = true
  }
})
watch(cityId, async (id) => {
  districts.value = []
  if (id === undefined) return
  try {
    const list = await referenceApi.districts(id)
    if (cityId.value === id) districts.value = list
  } catch {
    // the district is optional; the select stays empty
  }
})
const numberOrNull = (e: Event): number | null => {
  const v = (e.target as HTMLSelectElement).value
  return v === '' ? null : Number(v)
}
function onCity(e: Event): void {
  const id = numberOrNull(e)
  const a = { ...answers.value }
  if (id === null) delete a.place
  else a.place = { kind: 'area', cityId: id }
  answers.value = a
}
function onDistrict(e: Event): void {
  const id = numberOrNull(e)
  if (cityId.value === undefined) return
  answers.value = { ...answers.value, place: id === null ? { kind: 'area', cityId: cityId.value } : { kind: 'area', cityId: cityId.value, districtId: id } }
}
function locate(): void {
  locateError.value = null
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    locateError.value = t.search.locationUnsupported
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false
      answers.value = { ...answers.value, place: { kind: 'point', lat: pos.coords.latitude, lng: pos.coords.longitude } }
      advance()
    },
    (err) => {
      locating.value = false
      locateError.value = err.code === 1 ? t.search.locationDenied : t.search.locationFailed
    },
    { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 },
  )
}

// ---- 5 Format ----
function pickFormat(format: LessonFormat): void {
  answers.value = { ...answers.value, format }
  advance()
}
const formatLabel = (f: LessonFormat): string => (f === 'GROUP' ? t.finder.format.group : t.finder.format.oneToOne)

// ---- Results ----
const status = ref<'loading' | 'ready' | 'error'>('loading')
const items = ref<CourseCard[]>([])
const found = ref(0)
let token = 0
const filters = computed(() => buildFilters(answers.value))
const widenList = computed(() => widenOptions(answers.value))

async function load(): Promise<void> {
  const mine = ++token
  status.value = 'loading'
  try {
    const res = await searchApi.courses(filters.value, 1, FINDER_RESULTS)
    if (mine !== token) return
    items.value = res.items.slice(0, FINDER_RESULTS)
    found.value = res.totalElements
    status.value = 'ready'
  } catch {
    if (mine !== token) return
    status.value = 'error'
  }
}
watch(step, (now) => {
  if (now === 'results') void load()
  else token++
})
function widenAnswers(what: Widen): void {
  answers.value = widen(answers.value, what)
  void load()
}
function seeAll(): void {
  void router.push({ path: '/courses', query: serializeSearch({ filters: filters.value, view: 'list', page: 1 }) })
  close()
}
</script>

<template>
  <button type="button" class="btn secondary finder-open" data-test="finder-open" @click="open">
    <AppIcon name="search" />{{ t.finder.open }}
  </button>

  <dialog ref="dialog" class="finder" :aria-labelledby="'finder-heading'" data-test="finder" @close="onClosed" @click="onBackdrop">
    <div v-if="isOpen" class="finder-inner">
      <header class="top">
        <button v-if="showBack" type="button" class="btn quiet" data-test="back" @click="back"><AppIcon name="chevron-left" />{{ t.finder.back }}</button>
        <p v-if="step !== 'results'" class="progress" :aria-label="t.finder.progressLabel(number, total)" data-test="progress">{{ t.finder.progress(number, total) }}</p>
        <button type="button" class="btn quiet icon" :aria-label="t.finder.close" data-test="close" @click="close"><AppIcon name="close" /></button>
      </header>
      <div class="track" aria-hidden="true"><div class="bar" :style="{ inlineSize: `${percent}%` }" /></div>

      <div class="body">
        <!-- 1 Who -->
        <section v-if="step === 'who'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ t.finder.who.question }}</h2>
          <div class="options">
            <button type="button" class="opt" data-test="who-self" @click="pickWho('SELF')">{{ t.finder.who.self }}</button>
            <button type="button" class="opt" data-test="who-child" @click="pickWho('CHILD')">{{ t.finder.who.child }}</button>
          </div>
        </section>

        <!-- 2 Age -->
        <section v-else-if="step === 'age'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ answers.who === 'CHILD' ? t.finder.age.questionChild : t.finder.age.questionSelf }}</h2>
          <div v-if="answers.who === 'CHILD'" class="ages" role="group" :aria-label="t.finder.age.label">
            <button v-for="n in CHILD_AGES" :key="n" type="button" class="opt age" :aria-label="t.finder.age.years(n)" @click="pickAge(n)">{{ n }}</button>
          </div>
          <form v-else class="age-form" novalidate @submit.prevent="submitAge">
            <label class="field">
              <span>{{ t.finder.age.label }}</span>
              <input v-model="ageText" type="text" inputmode="numeric" autocomplete="off" maxlength="3" :aria-invalid="ageError" aria-describedby="finder-age-error" data-test="age-input" />
              <p v-if="ageError" id="finder-age-error" class="hint field-error" role="alert">{{ t.finder.age.errorSelf }}</p>
            </label>
            <button type="submit" class="btn" data-test="age-next">{{ t.finder.next }}</button>
          </form>
        </section>

        <!-- 3 Interest: the kind, then its branch -->
        <section v-else-if="step === 'interest' && picking === 'type'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ t.finder.interest.question }}</h2>
          <div class="options">
            <button v-for="type in COURSE_TYPES" :key="type" type="button" class="opt" :data-test="`type-${type}`" @click="pickType(type)">{{ typeLabel(type) }}</button>
          </div>
        </section>
        <section v-else-if="step === 'interest'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ t.finder.interest.branchQuestion(typeWord(answers.type!)) }}</h2>
          <p v-if="branchesState === 'loading'" class="muted" role="status">{{ t.finder.results.loading }}</p>
          <p v-else-if="branchesState === 'error'" class="muted" role="alert">{{ t.finder.interest.failed }}</p>
          <div class="chips">
            <button type="button" class="chip big" :aria-pressed="answers.branchId === undefined" data-test="branch-any" @click="pickBranch(undefined)">{{ t.finder.interest.anyBranch }}</button>
            <button v-for="b in shownBranches" :key="b.id" type="button" class="chip big" :aria-pressed="answers.branchId === b.id" data-test="branch" @click="pickBranch(b.id)">{{ branchName(b, lang) }}</button>
            <button v-if="!showAllBranches && branches.length > FEW_BRANCHES" type="button" class="chip big" data-test="branch-more" @click="showAllBranches = true">{{ t.finder.interest.more }}</button>
          </div>
        </section>

        <!-- 4 Place -->
        <section v-else-if="step === 'place'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ t.finder.place.question }}</h2>
          <button type="button" class="opt" :disabled="locating" data-test="locate" @click="locate"><AppIcon name="map-pin" />{{ locating ? t.finder.place.locating : t.finder.place.useLocation }}</button>
          <p v-if="locateError" class="muted" role="alert">{{ locateError }}</p>
          <p v-if="placesFailed" class="muted" role="alert">{{ t.finder.place.failed }}</p>
          <div class="selects">
            <label class="field">
              <span>{{ t.finder.place.city }}</span>
              <select :value="cityId ?? ''" data-test="city" @change="onCity">
                <option value="">{{ t.finder.place.pickCity }}</option>
                <option v-for="c in cities" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
            </label>
            <label v-if="cityId !== undefined" class="field">
              <span>{{ t.finder.place.district }}</span>
              <select :value="districtId ?? ''" data-test="district" @change="onDistrict">
                <option value="">{{ t.finder.place.anyDistrict }}</option>
                <option v-for="d in districts" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>
            </label>
          </div>
        </section>

        <!-- 5 Format -->
        <section v-else-if="step === 'format'" aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ t.finder.format.question }}</h2>
          <div class="options">
            <button v-for="f in LESSON_FORMATS" :key="f" type="button" class="opt" :data-test="`format-${f}`" @click="pickFormat(f)">{{ formatLabel(f) }}</button>
          </div>
        </section>

        <!-- Results -->
        <section v-else aria-labelledby="finder-heading">
          <h2 id="finder-heading" ref="heading" tabindex="-1">{{ status === 'ready' && found > 0 ? t.finder.results.found(found) : t.finder.title }}</h2>
          <p v-if="status === 'loading'" class="muted" role="status">{{ t.finder.results.loading }}</p>
          <template v-else-if="status === 'error'">
            <p role="alert">{{ t.finder.results.error }}</p>
            <button type="button" class="btn secondary" data-test="retry" @click="load">{{ t.finder.results.retry }}</button>
          </template>
          <template v-else-if="items.length > 0">
            <p v-if="found > items.length" class="muted">{{ t.finder.results.showing(items.length) }}</p>
            <ul class="list" :aria-label="t.finder.results.listLabel" data-test="results">
              <CourseRow v-for="card in items" :key="card.id" :card="card" :level="3" :show-heart="false" />
            </ul>
          </template>
          <template v-else>
            <p data-test="empty">{{ t.finder.results.empty }}</p>
            <template v-if="widenList.length">
              <p class="muted">{{ t.finder.results.emptyHint }}</p>
              <div class="chips">
                <button v-for="w in widenList" :key="w" type="button" class="chip big" :data-test="`widen-${w}`" @click="widenAnswers(w)">{{ t.finder.results.widen[w] }}</button>
              </div>
            </template>
          </template>
          <!-- Under the last result, not pinned to the bottom of the sheet (owner, 2026-12-18) -->
          <div class="foot after-results">
            <button v-if="status === 'ready' && items.length > 0" type="button" class="btn" data-test="see-all" @click="seeAll">{{ t.finder.results.seeAll }}</button>
            <button type="button" class="btn quiet" data-test="restart" @click="restart">{{ t.finder.results.restart }}</button>
          </div>
        </section>
      </div>

      <footer v-if="step !== 'results'" class="foot">
        <template v-if="step !== 'who'">
          <button v-if="step === 'place'" type="button" class="btn" :disabled="answers.place === undefined" data-test="place-next" @click="advance">{{ t.finder.next }}</button>
          <button type="button" class="btn quiet" data-test="skip" @click="skip">{{ t.finder.skip }}</button>
        </template>
        <button v-else type="button" class="btn quiet" data-test="skip" @click="advance">{{ t.finder.skip }}</button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.finder-open { gap: var(--s2); }
.finder {
  width: min(var(--w-dialog), calc(100% - 2 * var(--s4)));
  max-height: calc(100dvh - 2 * var(--s5));
  padding: 0;
  border: 0;
  border-radius: var(--card-radius);
  background: var(--raised);
  color: var(--ink);
  box-shadow: var(--shadow-dialog);
  overflow: hidden;
}
.finder[open] { display: flex; flex-direction: column; }
.finder::backdrop { background: var(--backdrop); }
.finder-inner { display: flex; flex-direction: column; min-height: 0; flex: 1 1 auto; max-height: inherit; }
.top { display: flex; align-items: center; gap: var(--s3); padding: var(--s3) var(--s4) var(--s2); }
.progress { margin: 0; margin-inline-start: auto; color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-label); }
.top .btn.icon { flex: none; margin-inline-start: auto; } /* the close button is always at the far right, with or without the progress count */
.top .btn:first-child:not(.icon) { margin-inline-start: calc(-1 * var(--s3)); }
.top .progress + .btn.icon { margin-inline-start: 0; }
.track { height: var(--h-track); margin-inline: var(--s5); border-radius: var(--radius-pill); background: var(--sunk); overflow: hidden; }
.bar { height: 100%; border-radius: var(--radius-pill); background: var(--primary); }
.body { padding: var(--s5); overflow-y: auto; flex: 1 1 auto; min-height: 0; }
h2 { font-size: var(--fs-section); margin: 0 0 var(--s4); }
h2:focus { outline: none; }
h2:focus-visible { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.options { display: grid; gap: var(--s3); }
.opt {
  display: flex; align-items: center; gap: var(--s3);
  width: 100%; min-height: calc(var(--target) + var(--s3)); padding: var(--s3) var(--s4);
  border: 0; border-radius: var(--radius); background: var(--field); color: var(--ink);
  font: inherit; font-weight: var(--fw-label); text-align: start; cursor: pointer;
}
.opt:hover:not(:disabled) { background: var(--field-hover); }
.opt:disabled { opacity: 0.5; cursor: not-allowed; }
.ages { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--s2); }
.opt.age { justify-content: center; padding-inline: 0; }
.chip.big { min-height: var(--target); }
.age-form { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--s3); }
.age-form .field { margin-bottom: 0; }
.age-form input { width: var(--w-field-num); }
.age-form .btn { margin-top: calc(var(--fs-text) * var(--lh) + var(--s1)); }
.selects { display: grid; gap: var(--s3); margin-top: var(--s4); }
.selects .field { margin-bottom: 0; }
.selects select { width: 100%; }
.muted { margin: var(--s2) 0 var(--s3); }
.list { list-style: none; margin: 0 0 var(--s3); padding: 0; display: flex; flex-direction: column; gap: var(--s3); }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); padding: var(--s3) var(--s5) var(--s5); }
.foot.after-results { padding: var(--s3) 0 0; }
@media (max-width: 599px) {
  .finder { inset: 0; width: 100%; max-width: none; height: 100%; max-height: none; border-radius: 0; }
  .finder-inner { max-height: none; }
  .body { padding: var(--s4); }
  .track { margin-inline: var(--s4); }
  .foot { padding: var(--s3) var(--s4) var(--s4); }
  .foot.after-results { padding: var(--s3) 0 0; }
}
</style>
