<script setup lang="ts">
import type { AccountType } from '@/api/types'
import { t } from '@/i18n'

const model = defineModel<AccountType>({ required: true })
</script>

<template>
  <fieldset class="type-select">
    <legend>{{ t.common.accountType }}</legend>
    <div class="tiles">
      <label class="tile">
        <input v-model="model" type="radio" name="accountType" value="USER" />
        <span>{{ t.common.typeUser }}</span>
      </label>
      <label class="tile">
        <input v-model="model" type="radio" name="accountType" value="PROVIDER_MANAGER" />
        <span>{{ t.common.typeProvider }}</span>
      </label>
    </div>
    <!-- Who each type is for, under the tiles; it follows the choice (owner 2026-12-23) -->
    <p class="hint" aria-live="polite">{{ model === 'PROVIDER_MANAGER' ? t.common.typeProviderHint : t.common.typeUserHint }}</p>
  </fieldset>
</template>

<style scoped>
.type-select { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.type-select legend { font-weight: var(--fw-label); margin-bottom: var(--s1); padding: 0; }
.tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s2); }
.tile {
  display: flex; align-items: center; justify-content: center; text-align: center;
  min-height: var(--target); padding: var(--s2) var(--s3);
  background: var(--field); color: var(--muted); border-radius: var(--radius);
  font-weight: var(--fw-label); cursor: pointer;
}
.tile:hover { background: var(--field-hover); color: var(--ink); }
.tile:has(input:checked) { background: var(--primary-soft); color: var(--primary-text); }
.tile:has(input:focus-visible) { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.tile input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.hint { margin: var(--s2) 0 0; color: var(--muted); font-size: var(--fs-small); }
</style>
