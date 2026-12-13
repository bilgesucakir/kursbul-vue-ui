<script setup lang="ts">
/**
 * The provider logo (the only provider picture; the cover photo was removed 2026-12-13): the current picture, "Ekle / Değiştir" and "Kaldır".
 * It only picks and checks the file; the page does the upload (doc 25) so it can show the result at the top.
 */
import { computed, ref, useId } from 'vue'
import type { ImageResponse } from '@/api/types'
import { checkImageFile } from '@/panel/imageCheck'
import { t } from '@/i18n'

const props = defineProps<{
  /** "Logo": used in the button names. */
  what: string
  image: ImageResponse | null
  alt: string
  busy: boolean
}>()
const emit = defineEmits<{ pick: [file: File]; remove: []; invalid: [message: string] }>()

const input = ref<HTMLInputElement | null>(null)
const hintId = useId()
const src = computed(() => (props.image ? props.image.urls.small : null))

function onChange(e: Event): void {
  const el = e.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = '' // the same file can be chosen again
  if (!file) return
  const problem = checkImageFile(file)
  if (problem) emit('invalid', problem)
  else emit('pick', file)
}
</script>

<template>
  <div class="upload">
    <div class="preview">
      <img v-if="src" :src="src" :alt="alt" :width="image?.width" :height="image?.height" />
      <span v-else class="muted">{{ t.provider.info.imageNone }}</span>
    </div>
    <div class="btn-row action-row">
      <input ref="input" class="visually-hidden" type="file" accept="image/jpeg,image/png" tabindex="-1" :aria-describedby="hintId" @change="onChange" />
      <button type="button" class="btn secondary small" :disabled="busy" :aria-label="`${image ? t.provider.info.imageChange : t.provider.info.imageAdd}: ${what}`" @click="input?.click()">
        {{ busy ? t.provider.info.imageUploading : image ? t.provider.info.imageChange : t.provider.info.imageAdd }}
      </button>
      <button v-if="image" type="button" class="btn danger small" :disabled="busy" :aria-label="`${t.provider.info.imageRemove}: ${what}`" @click="emit('remove')">
        {{ t.provider.info.imageRemove }}
      </button>
      <span :id="hintId" class="muted hint">{{ t.provider.info.imageHint }}</span>
    </div>
  </div>
</template>

<style scoped>
.upload { margin-bottom: var(--s4); }
.preview { display: flex; align-items: center; justify-content: center; width: var(--w-thumb); aspect-ratio: 1; margin-bottom: var(--s3); background: var(--field); border-radius: var(--radius-card); overflow: hidden; }
.preview img { width: 100%; height: 100%; object-fit: contain; }
.action-row { align-items: center; }
.hint { font-size: var(--fs-small); }
</style>
