<script setup lang="ts">
/** The ways to sign in: the password (cannot be removed here), and one Google and one Apple account that can be linked or unlinked. */
import { computed, onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import type { Identity, IdentityMethod } from '@/api/types'
import LinkAppleButton from '@/components/account/LinkAppleButton.vue'
import LinkGoogleButton from '@/components/account/LinkGoogleButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { formatDateTime } from '@/format'
import { errorMessage, t } from '@/i18n'

const ctx = useAccountContext()
const identities = ref<Identity[] | null>(null)
const loadError = ref<string | null>(null)
const toUnlink = ref<Identity | null>(null)
const busy = ref(false)

const has = (m: IdentityMethod) => identities.value?.some((i) => i.method === m) ?? false
const missingGoogle = computed(() => identities.value !== null && !has('GOOGLE'))
const missingApple = computed(() => identities.value !== null && !has('APPLE'))

function name(m: IdentityMethod): string {
  return m === 'GOOGLE' ? t.account.logins.google : m === 'APPLE' ? t.account.logins.apple : t.account.logins.password
}

async function load(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  loadError.value = null
  try {
    identities.value = await accountApi.identities(id)
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}

async function onLinked(): Promise<void> {
  ctx.notify({ kind: 'success', text: t.account.logins.linked })
  await load()
}

function onLinkError(message: string | null): void {
  ctx.notify(message ? { kind: 'error', text: message } : null)
}

async function unlink(): Promise<void> {
  const id = session.state.accountId
  const target = toUnlink.value
  if (!id || !target) return
  busy.value = true
  try {
    await accountApi.unlinkIdentity(id, target.id)
    ctx.notify({ kind: 'success', text: t.account.logins.unlinked })
    await load()
  } catch (e) {
    // For example LAST_LOGIN_METHOD: the API's refusal, in our words.
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
    toUnlink.value = null
  }
}

onMounted(load)
</script>

<template>
  <section aria-labelledby="logins-title" class="panel narrow">
    <h2 id="logins-title">{{ t.account.logins.title }}</h2>
    <div class="surface">

      <ErrorState v-if="loadError" :message="loadError" @retry="load" />
      <SkeletonRows v-else-if="!identities" :rows="2" />
      <ul v-else class="rows">
        <li v-for="i in identities" :key="i.id" class="row">
          <div class="row-main">
            <p class="row-title">{{ name(i.method) }}</p>
            <p v-if="i.providerEmail" class="muted">{{ t.account.logins.providerEmail(i.providerEmail) }}</p>
            <p v-if="i.lastUsedAt" class="muted">{{ t.account.logins.lastUsed(formatDateTime(i.lastUsedAt)) }}</p>
          </div>
          <button v-if="i.method !== 'EMAIL_PASSWORD'" class="btn secondary small" type="button" :disabled="busy" @click="toUnlink = i">
            {{ t.account.logins.unlink }}
          </button>
        </li>
      </ul>
    </div>
  </section>

  <section v-if="identities" aria-labelledby="add-title" class="panel narrow">
    <h2 id="add-title">{{ t.account.logins.addTitle }}</h2>
    <div class="surface">
      <p v-if="!missingGoogle && !missingApple">{{ t.account.logins.allLinked }}</p>
      <div class="social">
        <LinkGoogleButton v-if="missingGoogle" @linked="onLinked" @error="onLinkError" />
        <LinkAppleButton v-if="missingApple" @linked="onLinked" @error="onLinkError" />
      </div>
    </div>
  </section>

  <ConfirmDialog
    :open="toUnlink !== null"
    :title="t.account.logins.unlinkTitle(toUnlink ? name(toUnlink.method) : '')"
    :text="t.account.logins.unlinkText"
    :confirm-label="t.account.logins.unlink"
    undoable
    :busy="busy"
    @confirm="unlink"
    @cancel="toUnlink = null"
  />
</template>

<style scoped>
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s3); }
.row { display: flex; flex-wrap: wrap; gap: var(--s3); align-items: center; justify-content: space-between; padding: var(--s3) var(--s4); background: var(--sunk); border-radius: var(--radius); }
.row-main { min-width: 0; }
.row p { margin: 0; overflow-wrap: anywhere; }
/* "E-posta ve şifre" is a normal line of text, not a big headline */
.row-title { font-weight: var(--fw-label); font-size: var(--fs-base); }
/* the Google and Apple buttons keep their own width, left-aligned */
.social { justify-items: start; }
</style>
