<script setup lang="ts" generic="T extends object">
/**
 * The admin's simple data table (DESIGN.md section 8): a header, one row per item, the first column a link when
 * `firstTo` gives an address. On a `.table-frame` surface, no lines, cells do not wrap. Empty values show "–".
 * A cell can be replaced with the slot `cell-<key>` (props: row, value); the first column's slot content stays inside the link.
 * No email, phone or birth date column is ever put in an admin list (docs/admin-panel.md section 5).
 */
import { vStack } from '@/components/ui/stack'
import type { RouteLocationRaw } from 'vue-router'
import { t } from '@/i18n'

export interface DataColumn {
  key: string
  label: string
  align?: 'end'
}

const props = defineProps<{
  columns: DataColumn[]
  rows: T[]
  rowKey: (row: T) => string
  /** The address of the first column's link for a row; null (or no prop) means plain text. */
  firstTo?: (row: T) => RouteLocationRaw | null
  /** Read by screen readers only. */
  caption: string
}>()

function raw(row: T, key: string): unknown {
  return (row as Record<string, unknown>)[key]
}

function text(value: unknown): string {
  return value === null || value === undefined || value === '' ? t.admin.none : String(value)
}

function link(row: T): RouteLocationRaw | null {
  return props.firstTo ? props.firstTo(row) : null
}
</script>

<template>
  <div class="table-frame">
    <table v-stack class="data admin-table">
      <caption class="visually-hidden">{{ caption }}</caption>
      <thead>
        <tr>
          <th v-for="c in columns" :key="c.key" scope="col" :class="{ end: c.align === 'end' }">{{ c.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="rowKey(row)">
          <td v-for="(c, i) in columns" :key="c.key" :class="{ end: c.align === 'end' }">
            <RouterLink v-if="i === 0 && link(row)" :to="link(row)!">
              <slot :name="`cell-${c.key}`" :row="row" :value="raw(row, c.key)">{{ text(raw(row, c.key)) }}</slot>
            </RouterLink>
            <slot v-else :name="`cell-${c.key}`" :row="row" :value="raw(row, c.key)">{{ text(raw(row, c.key)) }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.admin-table td { white-space: nowrap; }
.admin-table th.end, .admin-table td.end { text-align: right; font-variant-numeric: tabular-nums; }
</style>
