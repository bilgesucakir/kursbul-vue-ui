<script setup lang="ts">
/** "Bağlantıyı kopyala" on a public course or kurum page: the page's own address without its query. The button says for a moment that it is done. */
import { onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { copyText } from '@/admin/clipboard'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

const DONE_MS = 2500
const emit = defineEmits<{ failed: [text: string] }>()
const route = useRoute()
const done = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy(): Promise<void> {
  if (!(await copyText(window.location.origin + route.path))) return emit('failed', t.visit.copyFailed)
  done.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (done.value = false), DONE_MS)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button type="button" class="btn secondary" data-test="copy-link" @click="copy"><AppIcon :name="done ? 'check' : 'link'" /><span aria-live="polite">{{ done ? t.visit.copied : t.visit.copyLink }}</span></button>
</template>
