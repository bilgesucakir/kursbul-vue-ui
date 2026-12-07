<script setup lang="ts">
/**
 * Çalışma saatleri (docs/tabs/panel-provider.md 1a): a mode (Hafta içi, Hafta sonu, Her gün, Özel seçim), the time range or
 * the seven days, and the public-holiday tick. It edits the `hours` object it is given (like ScheduleEditor edits its form).
 * There is no "clear": once the API has hours they can only be changed; before the first save the person can still back out.
 */
import { computed, useId } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'
import type { ProviderErrors } from '@/panel/providerForm'
import { changeMode, HOURS_MODES, hoursSummary, hoursToRequest, startHours, validateHours } from '@/panel/workingHours'
import type { HoursForm, HoursMode } from '@/panel/workingHours'

const props = defineProps<{
  hours: HoursForm
  errors: ProviderErrors
  /** True when the API already has hours: then there is nothing to back out of. */
  saved: boolean
  disabled?: boolean
}>()

const uid = useId()
const apiError = computed(() => props.errors.hours)
const summary = computed(() => {
  // Only while the times are readable: half-typed times would give a strange line.
  const wh = Object.keys(validateHours(props.hours)).length ? undefined : hoursToRequest(props.hours)
  return wh ? hoursSummary(wh) : []
})

function pick(mode: HoursMode): void {
  changeMode(props.hours, mode)
}
function tick(i: number, on: boolean): void {
  props.hours.days[i]!.open = on
}
</script>

<template>
  <fieldset
    class="hours"
    tabindex="-1"
    :aria-describedby="apiError ? `${uid}-error` : undefined"
    :aria-invalid="apiError ? 'true' : undefined"
  >
    <legend>{{ t.provider.info.workingHours }}</legend>

    <template v-if="!hours.enabled">
      <p class="muted none">{{ t.provider.hours.none }}</p>
      <button type="button" class="btn secondary" :disabled="disabled" @click="startHours(hours)">{{ t.provider.hours.add }}</button>
    </template>

    <template v-else>
      <fieldset class="modes">
        <legend>{{ t.provider.hours.days }}</legend>
        <label v-for="m in HOURS_MODES" :key="m" class="check">
          <input type="radio" :name="`${uid}-mode`" :value="m" :checked="hours.mode === m" :disabled="disabled" @change="pick(m)" />
          <span>{{ t.provider.hours.modes[m] }}</span>
        </label>
      </fieldset>

      <fieldset v-if="hours.mode !== 'CUSTOM'" class="range">
        <legend>{{ t.provider.hours.rangeDays[hours.mode] }}</legend>
        <div class="pair">
          <FormField :label="t.provider.hours.opens" v-slot="f">
            <input :id="f.id" v-model="hours.range.opensAt" type="time" :disabled="disabled" :aria-invalid="errors['hours.range'] ? 'true' : undefined" />
          </FormField>
          <FormField :label="t.provider.hours.closes" :error="errors['hours.range']" v-slot="f">
            <input
              :id="f.id"
              v-model="hours.range.closesAt"
              type="time"
              :disabled="disabled"
              :aria-describedby="f.describedby"
              :aria-invalid="f.invalid"
            />
          </FormField>
        </div>
      </fieldset>

      <div v-else class="days">
        <div v-for="(d, i) in hours.days" :key="i" class="day" role="group" :aria-labelledby="`${uid}-day-${i}`">
          <div class="day-row">
            <span :id="`${uid}-day-${i}`" class="day-name">{{ t.courses.days[i] }}</span>
            <label class="check day-open">
              <input type="checkbox" :checked="d.open" :disabled="disabled" @change="tick(i, ($event.target as HTMLInputElement).checked)" />
              <span>{{ t.provider.hours.open }}</span>
            </label>
            <div v-if="d.open" class="day-times">
              <label class="visually-hidden" :for="`${uid}-o-${i}`">{{ t.provider.hours.dayOpens(t.courses.days[i]!) }}</label>
              <input
                :id="`${uid}-o-${i}`"
                v-model="d.opensAt"
                type="time"
                :disabled="disabled"
                :aria-describedby="errors[`hours.day.${i}`] ? `${uid}-e-${i}` : undefined"
                :aria-invalid="errors[`hours.day.${i}`] ? 'true' : undefined"
              />
              <span aria-hidden="true">–</span>
              <label class="visually-hidden" :for="`${uid}-c-${i}`">{{ t.provider.hours.dayCloses(t.courses.days[i]!) }}</label>
              <input
                :id="`${uid}-c-${i}`"
                v-model="d.closesAt"
                type="time"
                :disabled="disabled"
                :aria-describedby="errors[`hours.day.${i}`] ? `${uid}-e-${i}` : undefined"
                :aria-invalid="errors[`hours.day.${i}`] ? 'true' : undefined"
              />
            </div>
            <span v-else class="muted day-times">{{ t.provider.hours.closed }}</span>
          </div>
          <p v-if="errors[`hours.day.${i}`]" :id="`${uid}-e-${i}`" class="field-error">{{ errors[`hours.day.${i}`] }}</p>
        </div>
      </div>

      <label class="check holidays">
        <input v-model="hours.publicHolidaysClosed" type="checkbox" :disabled="disabled" />
        <span>{{ t.provider.hours.holidays }}</span>
      </label>

      <div v-if="summary.length" class="preview">
        <p class="preview-label">{{ t.provider.hours.preview }}</p>
        <p v-for="line in summary" :key="line">{{ line }}</p>
      </div>

      <button v-if="!saved" type="button" class="btn quiet" :disabled="disabled" @click="hours.enabled = false">{{ t.provider.hours.cancel }}</button>
    </template>

    <p v-if="apiError" :id="`${uid}-error`" class="field-error" role="alert">{{ apiError }}</p>
  </fieldset>
</template>

<style scoped>
.hours { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.hours > legend { font-weight: 600; padding: 0; margin-bottom: var(--s2); }
.none { margin: 0 0 var(--s3); }
.modes, .range { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.modes { display: flex; flex-wrap: wrap; gap: 0 var(--s5); }
.modes legend, .range legend { font-weight: 600; padding: 0; margin-bottom: var(--s1); }
.modes .check { align-items: center; min-height: var(--target); margin-bottom: 0; }
.modes .check input { margin-top: 0; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); }
.days { margin: 0 0 var(--s3); }
.day { border-top: 1px solid var(--line); padding: var(--s2) 0; }
.day:last-child { border-bottom: 1px solid var(--line); }
.day-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.day-name { flex: 1 1 30%; min-width: 0; }
.day-open { flex: none; margin: 0; align-items: center; min-height: var(--target); }
.day-open input { margin-top: 0; }
.day-times { flex: 2 1 50%; min-width: 0; display: flex; align-items: center; gap: var(--s2); }
.day-times input { flex: 1 1 0; min-width: 0; }
.holidays { margin: 0 0 var(--s3); align-items: center; min-height: var(--target); }
.holidays input { margin-top: 0; }
.preview { background: var(--sunk); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s3); }
.preview p { margin: 0; }
.preview .preview-label { font-weight: 600; margin-bottom: var(--s1); }
.field-error { color: var(--error); font-weight: 600; font-size: var(--fs-small); margin: var(--s1) 0 var(--s3); }
@media (max-width: 599px) { .day-times { flex: 1 1 100%; } }
</style>
