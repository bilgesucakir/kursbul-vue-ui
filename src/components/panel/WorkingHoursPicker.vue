<script setup lang="ts">
/**
 * Çalışma saatleri (docs/tabs/panel-provider.md 1a): a mode (Hafta içi, Hafta sonu, Her gün, Özel seçim), the time range or
 * the seven days, and the public-holiday tick. It edits the `hours` object it is given (like ScheduleEditor edits its form).
 * There is no "clear": once the API has hours they can only be changed; before the first save the person can still back out.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, useId } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import TimeField from '@/components/ui/TimeField.vue'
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

/** The first and last time in the list: shops open early and some close late, so a wider list than the picker's default. */
const FIRST = '05:00'
const LAST = '23:30'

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
      <button type="button" class="btn secondary" :disabled="disabled" @click="startHours(hours)"><AppIcon name="plus" />{{ t.provider.hours.add }}</button>
    </template>

    <template v-else>
      <fieldset class="modes">
        <legend>{{ t.provider.hours.days }}</legend>
        <div class="chips">
          <label v-for="m in HOURS_MODES" :key="m" class="chip">
            <input type="radio" :name="`${uid}-mode`" :value="m" :checked="hours.mode === m" :disabled="disabled" @change="pick(m)" />
            <span>{{ t.provider.hours.modes[m] }}</span>
          </label>
        </div>
      </fieldset>

      <fieldset v-if="hours.mode !== 'CUSTOM'" class="range">
        <legend>{{ t.provider.hours.rangeDays[hours.mode] }}</legend>
        <div class="field-row">
          <FormField :label="t.provider.hours.opens" width="time" v-slot="f">
            <TimeField v-model="hours.range.opensAt" :id="f.id" :disabled="disabled" :invalid="!!errors['hours.range']" :min="FIRST" :max="LAST" />
          </FormField>
          <FormField :label="t.provider.hours.closes" :error="errors['hours.range']" width="time" v-slot="f">
            <TimeField v-model="hours.range.closesAt" :id="f.id" :disabled="disabled" :describedby="f.describedby" :invalid="!!f.invalid" :min="FIRST" :max="LAST" />
          </FormField>
        </div>
      </fieldset>

      <div v-else class="days">
        <div v-for="(d, i) in hours.days" :key="i" class="day" role="group" :aria-labelledby="`${uid}-day-${i}`">
          <div class="day-row">
            <label class="chip day-chip">
              <input type="checkbox" :checked="d.open" :disabled="disabled" @change="tick(i, ($event.target as HTMLInputElement).checked)" />
              <span :id="`${uid}-day-${i}`">{{ t.courses.days[i] }}</span>
            </label>
            <div v-if="d.open" class="day-times">
              <label class="visually-hidden" :for="`${uid}-o-${i}`">{{ t.provider.hours.dayOpens(t.courses.days[i]!) }}</label>
              <TimeField
                v-model="d.opensAt"
                :id="`${uid}-o-${i}`"
                :disabled="disabled"
                :min="FIRST"
                :max="LAST"
                :describedby="errors[`hours.day.${i}`] ? `${uid}-e-${i}` : undefined"
                :invalid="!!errors[`hours.day.${i}`]"
              />
              <span aria-hidden="true" class="dash">–</span>
              <label class="visually-hidden" :for="`${uid}-c-${i}`">{{ t.provider.hours.dayCloses(t.courses.days[i]!) }}</label>
              <TimeField
                v-model="d.closesAt"
                :id="`${uid}-c-${i}`"
                :disabled="disabled"
                :min="FIRST"
                :max="LAST"
                :describedby="errors[`hours.day.${i}`] ? `${uid}-e-${i}` : undefined"
                :invalid="!!errors[`hours.day.${i}`]"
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

      <template v-if="summary.length">
        <p class="preview-label">{{ t.provider.hours.preview }}</p>
        <div class="preview">
          <p v-for="line in summary" :key="line">{{ line }}</p>
        </div>
      </template>

      <button v-if="!saved" type="button" class="btn quiet" :disabled="disabled" @click="hours.enabled = false">{{ t.provider.hours.cancel }}</button>
    </template>

    <p v-if="apiError" :id="`${uid}-error`" class="field-error" role="alert">{{ apiError }}</p>
  </fieldset>
</template>

<style scoped>
.hours { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.hours > legend { font-weight: var(--fw-label); padding: 0; margin-bottom: var(--s2); }
.none { margin: 0 0 var(--s3); }
.modes, .range { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.modes legend, .range legend { font-weight: var(--fw-label); padding: 0; margin-bottom: var(--s2); }
.range .field-row { margin-bottom: var(--s2); }
.days { display: grid; gap: var(--s2); margin: 0 0 var(--s3); }
.day-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
.day-chip { flex: none; min-width: var(--w-chip-day); justify-content: center; }
.day-times { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.day-times .dash { color: var(--faint); }
.holidays { margin: 0 0 var(--s3); align-items: center; min-height: var(--target); }
.holidays input { margin-top: 0; }
.preview { background: var(--field); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s3); }
.preview p { margin: 0; }
.preview-label { font-weight: var(--fw-label); margin: 0 0 var(--s1); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
