<script setup lang="ts">
import { ref } from 'vue'
import { accountApi } from '@/api/auth'
import DeleteAccountSection from '@/components/account/DeleteAccountSection.vue'
import { useAccountContext } from '@/account/context'
import { exportFileName, saveBlob } from '@/account/download'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const ctx = useAccountContext()
const busy = ref(false)

/** The file is fetched with the Authorization header and saved from a temporary object URL; no token is ever in an address. */
async function download(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  ctx.notify(null)
  busy.value = true
  try {
    saveBlob(await accountApi.exportData(id), exportFileName())
    ctx.notify({ kind: 'success', text: t.account.data.downloaded })
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="ctx.account.value">
    <section aria-labelledby="export-title" class="block-section">
      <h2 id="export-title">{{ t.account.data.downloadTitle }}</h2>
      <p>{{ t.account.data.downloadText }}</p>
      <button class="btn" type="button" :disabled="busy" @click="download">
        {{ busy ? t.account.data.downloading : t.account.data.download }}
      </button>
    </section>
    <DeleteAccountSection :has-password="ctx.account.value.hasPassword" />
  </div>
</template>

<style scoped>
.block-section { margin-bottom: var(--s7); }
</style>
