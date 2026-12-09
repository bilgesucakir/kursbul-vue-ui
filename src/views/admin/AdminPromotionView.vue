<script setup lang="ts">
/**
 * One promotion, or a new one (`/admin/promotions/new`) (docs/admin-panel.md 3.11, API doc 28 section 3).
 * The form: sponsor name, title and conditions in Turkish and English, optional code, https sponsor link, start and end
 * (our own day and time pickers), order. No logo: the API has no logo route yet (doc 28 section 5).
 * Actions: Kaydet (a draft stays a draft), Yayınla, Bitir (a live one; confirm first), Sil (drafts only; confirm first).
 * Checks run before anything is sent; the API's errors (PROMOTION_NOT_ACTIVE, PROMOTION_NOT_DRAFT ...) show as our own words.
 * İndirim (a course's own discount) is a different thing and appears nowhere here.
 */
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminPromotion } from '@/api/adminTypes'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import DateField from '@/components/ui/DateField.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import TimeField from '@/components/ui/TimeField.vue'
import { adminErrorMessage } from '@/admin/errors'
import { emptyForm, formFromPromotion, LIMITS, toRequest, validateForm } from '@/admin/promotion'
import type { PromotionField, PromotionForm } from '@/admin/promotion'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const promotionId = computed(() => (typeof route.params.id === 'string' && route.params.id !== 'new' ? route.params.id : ''))
const isNew = computed(() => promotionId.value === '')
const p = computed(() => t.adminCatalog.promotions)
usePageTitle(() => (isNew.value ? p.value.newTitle : p.value.editTitle))

const promo = ref<AdminPromotion | null>(null)
const loading = ref(false)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const actionError = ref<string | null>(null)
const busy = ref(false)

const form = reactive<PromotionForm>(emptyForm())
const errors = ref<Partial<Record<PromotionField, string>>>({})

function fill(v: AdminPromotion | null): void {
  Object.assign(form, v ? formFromPromotion(v) : emptyForm())
  errors.value = {}
}

async function load(): Promise<void> {
  if (isNew.value) {
    promo.value = null
    fill(null)
    return
  }
  if (promo.value?.id === promotionId.value) return
  loading.value = true
  loadError.value = null
  try {
    promo.value = await adminApi.promotion(promotionId.value)
    fill(promo.value)
  } catch (e) {
    loadError.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
watch(promotionId, load, { immediate: true })

const status = computed(() => promo.value?.status ?? 'DRAFT')
const ended = computed(() => status.value === 'ENDED')
const isDraft = computed(() => status.value === 'DRAFT')
const isActive = computed(() => status.value === 'ACTIVE')

function words(): Partial<Record<PromotionField, string>> {
  const found = validateForm(form)
  const out: Partial<Record<PromotionField, string>> = {}
  for (const [k, code] of Object.entries(found)) {
    const msg = p.value.validation[code as keyof typeof p.value.validation]
    const limit = LIMITS[k as keyof typeof LIMITS]
    out[k as PromotionField] = code === 'tooLong' && typeof msg === 'function' ? (msg as (n: number) => string)(limit ?? 0) : (msg as string)
  }
  return out
}

/** Saves: `target` is the status to send (DRAFT, ACTIVE), or undefined to keep the current one. */
async function save(target: 'DRAFT' | 'ACTIVE' | undefined, done: string): Promise<void> {
  if (busy.value) return
  notice.value = null
  actionError.value = null
  errors.value = words()
  if (Object.keys(errors.value).length > 0) {
    actionError.value = p.value.validation.fix
    return
  }
  busy.value = true
  try {
    const body = toRequest(form, target)
    if (isNew.value) {
      const created = await adminApi.createPromotion(body)
      promo.value = created
      fill(created)
      notice.value = done
      await router.replace({ path: `/admin/promotions/${created.id}` })
    } else {
      const saved = await adminApi.replacePromotion(promotionId.value, { ...body, version: promo.value!.version })
      promo.value = saved
      fill(saved)
      notice.value = done
    }
  } catch (e) {
    actionError.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}

const saveDraft = () => save(isActive.value ? undefined : 'DRAFT', isNew.value ? p.value.done.created : isActive.value ? p.value.done.saved : p.value.done.created)
const publish = () => save('ACTIVE', p.value.done.published)

// ---- Bitir and Sil: the confirm step first, nothing is sent before it
const pending = ref<'end' | 'delete' | null>(null)
const dialogError = ref<string | null>(null)

function ask(kind: 'end' | 'delete'): void {
  notice.value = null
  actionError.value = null
  dialogError.value = null
  pending.value = kind
}
function cancel(): void {
  if (!busy.value) pending.value = null
}
async function confirm(): Promise<void> {
  const kind = pending.value
  if (!kind || busy.value || !promo.value) return
  busy.value = true
  dialogError.value = null
  try {
    if (kind === 'end') {
      promo.value = await adminApi.endPromotion(promo.value.id)
      fill(promo.value)
      pending.value = null
      notice.value = p.value.done.ended
    } else {
      await adminApi.deletePromotion(promo.value.id)
      pending.value = null
      await router.push({ path: '/admin/promotions', query: { done: 'deleted' } })
    }
  } catch (e) {
    dialogError.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
const dialog = computed(() =>
  pending.value === 'delete'
    ? { title: p.value.dialogs.deleteTitle(promo.value?.sponsorName ?? ''), text: p.value.dialogs.deleteText, confirm: p.value.dialogs.deleteConfirm }
    : { title: p.value.dialogs.endTitle, text: p.value.dialogs.endText, confirm: p.value.dialogs.endConfirm },
)
</script>

<template>
  <p><RouterLink to="/admin/promotions">{{ p.backToList }}</RouterLink></p>
  <h1>{{ isNew ? p.newTitle : p.editTitle }}</h1>
  <SkeletonRows v-if="loading" :rows="4" />
  <ErrorState v-else-if="loadError" :message="loadError" @retry="load" />
  <template v-else>
    <PageMessage kind="success" :message="notice" />
    <PageMessage kind="error" :message="actionError" />
    <p v-if="promo" class="muted" data-test="state">
      {{ p.statuses[promo.status] }}. {{ promo.shownNow ? p.shownNow : p.notShown }}
    </p>
    <p v-if="ended" class="muted" data-test="locked">{{ p.endedLocked }}</p>

    <form class="surface form" novalidate data-test="form" @submit.prevent>
      <fieldset :disabled="ended || busy">
        <FormField :label="p.form.sponsorName" :error="errors.sponsorName" v-slot="f">
          <input :id="f.id" v-model="form.sponsorName" type="text" :maxlength="LIMITS.sponsorName" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="sponsor" />
        </FormField>
        <FormField :label="p.form.titleTr" :error="errors.titleTr" width="full" v-slot="f">
          <input :id="f.id" v-model="form.titleTr" type="text" :maxlength="LIMITS.titleTr" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="title-tr" />
        </FormField>
        <FormField :label="p.form.titleEn" :error="errors.titleEn" width="full" v-slot="f">
          <input :id="f.id" v-model="form.titleEn" type="text" :maxlength="LIMITS.titleEn" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="title-en" />
        </FormField>
        <FormField :label="p.form.bodyTr" optional :hint="p.form.bodyHint" :error="errors.bodyTr" width="full" v-slot="f">
          <textarea :id="f.id" v-model="form.bodyTr" rows="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="body-tr" />
        </FormField>
        <FormField :label="p.form.bodyEn" optional :error="errors.bodyEn" width="full" v-slot="f">
          <textarea :id="f.id" v-model="form.bodyEn" rows="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="body-en" />
        </FormField>
        <FormField :label="p.form.code" optional :hint="p.form.codeHint" :error="errors.code" v-slot="f">
          <input :id="f.id" v-model="form.code" type="text" :maxlength="LIMITS.code" autocomplete="off" spellcheck="false" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="code" />
        </FormField>
        <FormField :label="p.form.url" optional :hint="p.form.urlHint" :error="errors.url" width="full" v-slot="f">
          <input :id="f.id" v-model="form.url" type="url" inputmode="url" autocomplete="off" spellcheck="false" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="url" />
        </FormField>

        <div class="field-row">
          <FormField :label="p.form.startsDay" :error="errors.startsDay" v-slot="f">
            <DateField v-model="form.startsDay" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :disabled="ended || busy" />
          </FormField>
          <FormField :label="p.form.startsTime" v-slot="f">
            <TimeField v-model="form.startsTime" :id="f.id" min="00:00" max="23:30" :disabled="ended || busy" />
          </FormField>
        </div>
        <div class="field-row">
          <FormField :label="p.form.endsDay" :error="errors.endsDay" v-slot="f">
            <DateField v-model="form.endsDay" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :disabled="ended || busy" />
          </FormField>
          <FormField :label="p.form.endsTime" v-slot="f">
            <TimeField v-model="form.endsTime" :id="f.id" min="00:00" max="23:30" :disabled="ended || busy" />
          </FormField>
        </div>
        <FormField :label="p.form.sortOrder" :hint="p.form.sortOrderHint" :error="errors.sortOrder" width="num" v-slot="f">
          <input :id="f.id" v-model="form.sortOrder" type="text" inputmode="numeric" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="order" />
        </FormField>
      </fieldset>

      <div v-if="!ended" class="btn-row">
        <button type="button" class="btn" :disabled="busy" data-test="save" @click="saveDraft">{{ busy ? p.actions.saving : p.actions.save }}</button>
        <button v-if="isNew || isDraft" type="button" class="btn secondary" :disabled="busy" data-test="publish" @click="publish">{{ p.actions.publish }}</button>
        <button v-if="isActive" type="button" class="btn secondary" :disabled="busy" data-test="end" @click="ask('end')">{{ p.actions.end }}</button>
        <button v-if="isDraft && promo" type="button" class="btn danger" :disabled="busy" data-test="delete" @click="ask('delete')">{{ p.actions.delete }}</button>
      </div>
    </form>
  </template>

  <ConfirmDialog :open="pending !== null" :title="dialog.title" :text="dialog.text" :confirm-label="busy ? p.dialogs.working : dialog.confirm" :busy="busy" @confirm="confirm" @cancel="cancel">
    <PageMessage kind="error" :message="dialogError" />
  </ConfirmDialog>
</template>

<style scoped>
.form { padding: var(--s5); max-width: var(--w-form); margin-top: var(--s3); }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.form .btn-row { margin-top: var(--s5); }
</style>
