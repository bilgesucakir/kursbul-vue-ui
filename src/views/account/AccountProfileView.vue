<script setup lang="ts">
import { ref } from 'vue'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import AppearanceSection from '@/components/account/AppearanceSection.vue'
import FormField from '@/components/ui/FormField.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'
import { checkName, normalizeName } from '@/validation'

const ctx = useAccountContext()
const current = ctx.account.value

const firstName = ref(current?.firstName ?? '')
const lastName = ref(current?.lastName ?? '')
const phone = ref(current?.phone ?? '')
const errs = ref<{ firstName: string | null; lastName: string | null; phone: string | null }>({ firstName: null, lastName: null, phone: null })
const busy = ref(false)

async function submit(): Promise<void> {
  const id = session.state.accountId
  const account = ctx.account.value
  if (!id || !account) return
  ctx.notify(null)
  errs.value = { firstName: checkName(firstName.value), lastName: checkName(lastName.value), phone: null }
  if (errs.value.firstName || errs.value.lastName) {
    ctx.notify({ kind: 'error', text: t.validation.fixFields })
    return
  }
  busy.value = true
  try {
    // PUT /profile replaces everything: what is not sent is cleared. The home location is not edited here, so it is sent back as it is;
    // the language is left out on purpose (the API then keeps it).
    const saved = await accountApi.updateProfile(id, {
      firstName: normalizeName(firstName.value),
      lastName: normalizeName(lastName.value),
      phone: phone.value.trim() || null,
      homeCityId: account.homeCityId,
      homeDistrictId: account.homeDistrictId,
      homeNeighborhoodId: account.homeNeighborhoodId,
    })
    ctx.setAccount(saved)
    firstName.value = saved.firstName
    lastName.value = saved.lastName
    phone.value = saved.phone ?? ''
    ctx.notify({ kind: 'success', text: t.account.profile.saved })
  } catch (e) {
    const badPhone = e instanceof ApiError && e.code === 'INVALID_PHONE'
    if (badPhone) errs.value.phone = errorMessage(e)
    ctx.notify({ kind: 'error', text: badPhone ? t.validation.fixFields : errorMessage(e) })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="profile-title" class="panel">
    <h2 id="profile-title">{{ t.account.profile.title }}</h2>
    <div class="surface">
      <form novalidate @submit.prevent="submit">
        <div class="field-row">
          <FormField :label="t.common.firstName" :error="errs.firstName" width="short" v-slot="f">
            <input :id="f.id" v-model="firstName" type="text" autocomplete="given-name" maxlength="100" required
              :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.common.lastName" :error="errs.lastName" width="short" v-slot="f">
            <input :id="f.id" v-model="lastName" type="text" autocomplete="family-name" maxlength="100" required
              :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
        <FormField :label="t.account.profile.phone" :error="errs.phone" optional width="short" v-slot="f">
          <input :id="f.id" v-model="phone" type="tel" autocomplete="tel" maxlength="30" :placeholder="t.common.phoneExample"
            :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <button class="btn" type="submit" :disabled="busy">
          {{ busy ? t.account.profile.saving : t.account.profile.save }}
        </button>
      </form>
    </div>
  </section>

  <section aria-labelledby="profile-email-title" class="panel">
    <h2 id="profile-email-title">{{ t.account.profile.email }}</h2>
    <div class="surface">
      <p class="email-line">
        <span class="email-value">{{ ctx.account.value?.email }}</span>
        <span :class="['pill', ctx.account.value?.emailVerified ? 'ok' : 'warn']">
          <span class="dot" aria-hidden="true" />
          {{ ctx.account.value?.emailVerified ? t.account.emailVerified : t.account.emailNotVerified }}
        </span>
      </p>
      <RouterLink to="/account/security" class="btn secondary">{{ t.account.profile.emailChange }}</RouterLink>
    </div>
  </section>

  <AppearanceSection />
</template>

<style scoped>
/* Ad / Soyad and Telefon: the same air between all rows */
.field-row { margin-bottom: var(--gap-block); }
.email-line { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s3); align-items: center; margin: 0 0 var(--s3); }
.email-value { overflow-wrap: anywhere; font-weight: var(--fw-label); }
</style>
