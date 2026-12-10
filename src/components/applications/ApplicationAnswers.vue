<script setup lang="ts">
/**
 * Every answer of one application as it was sent (both sides): the applicant, who applied, the guardian, the note and the health
 * block in a block of its own marked "Sağlık bilgisi". Everything a person wrote is shown as text (line breaks kept with CSS),
 * never as markup. Nothing here is logged or stored.
 */
import { computed } from 'vue'
import type { ApplicationDetail } from '@/api/types'
import { fullName } from '@/applications/display'
import { formatDay, formatPhone } from '@/format'
import { t } from '@/i18n'

const props = defineProps<{ app: ApplicationDetail; side: 'user' | 'provider' }>()
const a = computed(() => props.app.applicant)
const madeBy = computed(() => (props.side === 'user' ? t.appView.madeByUser : t.appView.madeByProvider)[props.app.relationship] ?? '')
</script>

<template>
  <div class="answers">
    <section aria-labelledby="ans-applicant">
      <h2 id="ans-applicant">{{ side === 'user' ? t.appView.details : t.appView.applicant }}</h2>
      <div class="surface">
        <!-- Every filled answer of the applicant, in one box; an empty one is not shown -->
        <dl class="facts" data-test="details">
          <div class="fact"><dt>{{ t.appView.name }}</dt><dd class="text" data-test="applicant-name">{{ fullName(a) }}</dd></div>
          <div class="fact"><dt>{{ t.appView.birthDate }}</dt><dd>{{ formatDay(a.birthDate) }} ({{ t.appView.ageYears(a.age) }})</dd></div>
          <div v-if="a.gender" class="fact"><dt>{{ t.appView.gender }}</dt><dd>{{ t.appView.genders[a.gender] }}</dd></div>
          <div v-if="a.phone?.trim()" class="fact"><dt>{{ t.appView.phone }}</dt><dd class="text" data-test="applicant-phone">{{ formatPhone(a.phone) }}</dd></div>
          <div v-if="a.grade !== null" class="fact"><dt>{{ t.appView.grade }}</dt><dd>{{ t.appView.gradeValue(a.grade) }}</dd></div>
          <div v-if="madeBy" class="fact"><dt>{{ t.appView.madeBy }}</dt><dd>{{ madeBy }}</dd></div>
          <template v-if="app.guardian">
            <div class="fact"><dt>{{ t.appView.guardianName }}</dt><dd class="text" data-test="guardian-name">{{ fullName(app.guardian) }}</dd></div>
            <div v-if="app.guardian.phone?.trim()" class="fact"><dt>{{ t.appView.guardianPhone }}</dt><dd class="text" data-test="guardian-phone">{{ formatPhone(app.guardian.phone) }}</dd></div>
            <div v-if="app.guardian.relationship" class="fact"><dt>{{ t.appView.guardianRelationship }}</dt><dd>{{ t.appView.relationships[app.guardian.relationship] }}</dd></div>
          </template>
          <div v-if="app.notes?.trim()" class="fact"><dt>{{ t.appView.notes }}</dt><dd class="text" data-test="notes">{{ app.notes }}</dd></div>
        </dl>
      </div>
    </section>

    <section v-if="app.health" aria-labelledby="ans-health" data-test="health">
      <h2 id="ans-health">{{ t.appView.health }}</h2>
      <div class="surface health">
        <p class="muted">{{ side === 'user' ? t.appView.healthUserNote : t.appView.healthProviderNote }}</p>
        <dl class="facts">
          <div v-if="app.health.heightCm !== null" class="fact"><dt>{{ t.appView.height }}</dt><dd>{{ t.appView.heightValue(app.health.heightCm) }}</dd></div>
          <div v-if="app.health.weightKg !== null" class="fact"><dt>{{ t.appView.weight }}</dt><dd>{{ t.appView.weightValue(app.health.weightKg) }}</dd></div>
          <div class="fact"><dt>{{ t.appView.supportNeeds }}</dt><dd>{{ app.health.hasSupportNeeds ? t.appView.yes : t.appView.no }}</dd></div>
          <div v-if="app.health.supportNeedsText" class="fact"><dt>{{ t.appView.supportText }}</dt><dd class="text" data-test="support-text">{{ app.health.supportNeedsText }}</dd></div>
        </dl>
      </div>
    </section>

    <p v-if="app.healthWarningsAcknowledged" class="muted">{{ t.appView.warningsAck }}</p>
  </div>
</template>

<style scoped>
.answers { display: flex; flex-direction: column; gap: var(--s4); }
.answers h2 { font-size: var(--fs-item); margin: 0 0 var(--s3); }
.facts { margin: 0; }
.fact { display: grid; grid-template-columns: 10rem minmax(0, 1fr); gap: var(--s3); padding: var(--s1) 0; }
.fact dt { color: var(--muted); }
.fact dd { margin: 0; }
.text { white-space: pre-line; overflow-wrap: anywhere; }
/* Health answers sit in a tinted block of their own */
.health { background: var(--primary-soft); }
.health .muted { margin: 0 0 var(--s2); }
p.text { margin: 0; }
.answers > p { margin: 0; }
@media (max-width: 599px) { .fact { grid-template-columns: 1fr; gap: 0; } }
</style>
