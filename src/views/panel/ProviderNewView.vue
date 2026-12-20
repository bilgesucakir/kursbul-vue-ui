<script setup lang="ts">
/**
 * /panel/new (docs/tabs/panel-provider.md section 0): create the kurum, or join one with an invitation code.
 * The API needs a phone or an email to create (doc 15, CONTACT_REQUIRED), and a kurum has no city: its places are its locations.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import FormField from '@/components/ui/FormField.vue'
import { flashText, setFlash, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { emptyProviderForm, fieldForProviderErrorCode, formToRequest, LIMITS, PROVIDER_TYPES, validateNewProvider } from '@/panel/providerForm'
import type { ProviderErrors } from '@/panel/providerForm'

const router = useRouter()
const { notice, show, clear, focusFirstError } = useNotice()
const flash = takeFlash() // for example "Kurumunuz silindi."
if (flash) show('success', flashText(flash))

const mode = ref<'create' | 'join'>('create')
const form = reactive(emptyProviderForm('CLUB'))
const errors = ref<ProviderErrors>({})
const code = ref('')
const codeError = ref<string | null>(null)
const busy = ref(false)
const formEl = ref<HTMLElement | null>(null)

// Only a manager without a kurum belongs here (the invitation code is entered nowhere else): owner and staff go to /panel.
const alreadyMember = currentProvider.state.providers.length > 0
if (alreadyMember) void router.replace('/panel')

function switchTo(next: 'create' | 'join'): void {
  clear()
  errors.value = {}
  codeError.value = null
  mode.value = next
}

async function finish(key: 'providerCreated' | 'providerJoined'): Promise<void> {
  setFlash(key)
  await currentProvider.load()
  await router.replace('/panel/provider')
}

async function create(): Promise<void> {
  clear()
  errors.value = validateNewProvider(form)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(formEl.value)
    return
  }
  busy.value = true
  try {
    await providerApi.create(formToRequest(form, { includeAll: false }))
    await finish('providerCreated')
  } catch (e) {
    const field = e instanceof ApiError ? fieldForProviderErrorCode(e.code) : null
    if (field && errors.value) {
      errors.value = { [field]: errorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirstError(formEl.value)
    } else {
      show('error', errorMessage(e))
    }
  } finally {
    busy.value = false
  }
}

async function accept(): Promise<void> {
  clear()
  const token = code.value.trim()
  codeError.value = token ? null : t.provider.created.codeRequired
  if (codeError.value) {
    await focusFirstError(formEl.value)
    return
  }
  busy.value = true
  try {
    await providerApi.acceptInvitation(token)
    code.value = ''
    await finish('providerJoined')
  } catch (e) {
    // INVALID_INVITATION, INVITATION_EMAIL_MISMATCH, ALREADY_PROVIDER_MEMBER: each has its own text
    codeError.value = errorMessage(e)
    await focusFirstError(formEl.value)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <template v-if="!alreadyMember">
  <PageHeader :title="t.provider.created.title" />
  <NoticeBar :notice="notice" />

  <div ref="formEl" class="new-form surface">
    <form v-if="mode === 'create'" novalidate @submit.prevent="create">
      <FormField :label="t.provider.created.type" width="short" v-slot="f">
        <select :id="f.id" v-model="form.providerType">
          <option v-for="type in PROVIDER_TYPES" :key="type" :value="type">{{ t.provider.types[type] }}</option>
        </select>
      </FormField>
      <FormField :label="t.provider.created.name" :error="errors.name" v-slot="f">
        <input :id="f.id" v-model="form.name" type="text" required :maxlength="LIMITS.name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <p class="alert info">{{ t.provider.created.publicNote }}</p>
      <div class="field-row contact">
      <FormField :label="t.provider.created.phone" :error="errors.phone" width="short" v-slot="f">
        <input :id="f.id" v-model="form.phone" type="tel" autocomplete="off" :maxlength="LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.provider.created.email" :error="errors.email" v-slot="f">
        <input :id="f.id" v-model="form.email" type="email" autocomplete="off" :maxlength="LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      </div>
      <div class="btn-row">
        <button class="btn" type="submit" :disabled="busy"><AppIcon name="check" />{{ busy ? t.provider.created.submitting : t.provider.created.submit }}</button>
        <button class="btn quiet" type="button" :disabled="busy" @click="switchTo('join')">{{ t.provider.created.haveCode }}</button>
      </div>
    </form>

    <form v-else novalidate @submit.prevent="accept">
      <h2>{{ t.provider.created.codeTitle }}</h2>
      <p>{{ t.provider.created.codeIntro }}</p>
      <FormField :label="t.provider.created.codeLabel" :error="codeError" v-slot="f">
        <input :id="f.id" v-model="code" type="text" autocomplete="off" spellcheck="false" maxlength="200" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <div class="btn-row">
        <button class="btn" type="submit" :disabled="busy"><AppIcon name="check" />{{ busy ? t.provider.created.codeSubmitting : t.provider.created.codeSubmit }}</button>
        <button class="btn quiet" type="button" :disabled="busy" @click="switchTo('create')">{{ t.provider.created.back }}</button>
      </div>
    </form>
  </div>
  </template>
</template>

<style scoped>
.new-form { max-width: var(--w-form); }
.new-form h2 { margin-bottom: var(--s2); font-size: var(--fs-item); }
.contact { margin-bottom: var(--gap-block); }
</style>
