<script setup lang="ts">
import { ref } from 'vue'
import { accountApi } from '@/api/auth'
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
const errs = ref<{ firstName: string | null; lastName: string | null }>({ firstName: null, lastName: null })
const busy = ref(false)

async function submit(): Promise<void> {
  const id = session.state.accountId
  const account = ctx.account.value
  if (!id || !account) return
  ctx.notify(null)
  errs.value = { firstName: checkName(firstName.value), lastName: checkName(lastName.value) }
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
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="profile-title">
    <h2 id="profile-title">{{ t.account.profile.title }}</h2>
    <p>{{ t.account.profile.intro }}</p>
    <form novalidate @submit.prevent="submit">
      <FormField :label="t.common.firstName" :error="errs.firstName" v-slot="f">
        <input :id="f.id" v-model="firstName" type="text" autocomplete="given-name" maxlength="100" required
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.common.lastName" :error="errs.lastName" v-slot="f">
        <input :id="f.id" v-model="lastName" type="text" autocomplete="family-name" maxlength="100" required
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.account.profile.phone" :hint="t.account.profile.phoneHint" optional v-slot="f">
        <input :id="f.id" v-model="phone" type="tel" autocomplete="tel" maxlength="30"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <button class="btn" type="submit" :disabled="busy">
        {{ busy ? t.account.profile.saving : t.account.profile.save }}
      </button>
    </form>

    <h2 class="email-title">{{ t.account.profile.email }}</h2>
    <p class="email-line">
      <span class="email-value">{{ ctx.account.value?.email }}</span>
      <span class="muted">{{ ctx.account.value?.emailVerified ? t.account.emailVerified : t.account.emailNotVerified }}</span>
    </p>
    <RouterLink to="/account/security">{{ t.account.profile.emailChange }}</RouterLink>
  </section>
</template>

<style scoped>
.email-title { margin-top: var(--s6); }
.email-line { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s3); align-items: baseline; margin: 0 0 var(--s2); }
.email-value { overflow-wrap: anywhere; font-weight: 600; }
</style>
