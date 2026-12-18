<script setup lang="ts">
/** Renders the blocks of a parsed legal text with ordinary elements (no v-html). */
import LegalInline from '@/components/LegalInline.vue'
import { formatDay } from '@/format'
import { t } from '@/i18n'
import type { Block } from '@/legal/markdown'

/** A version that is a date ("2026-12-01") reads as "(1 Aralık 2026)"; any other version keeps the plain "Sürüm: …". */
function versionText(v: string): string {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDay(v) : ''
  return day ? t.legal.versionDated(day) : t.legal.version(v)
}

defineProps<{
  blocks: Block[]
  /** Text version from the API; the "last updated" line shows it, or nothing while it is not loaded. */
  version?: string
  /** Language of the text (not of the page): sets `lang` so screen readers and hyphenation use the right one. */
  lang: 'tr' | 'en'
}>()
</script>

<template>
  <article class="legal-text" :lang="lang">
    <template v-for="(b, i) in blocks" :key="i">
      <h1 v-if="b.type === 'heading' && b.level === 1"><LegalInline :parts="b.children" /></h1>
      <h2 v-else-if="b.type === 'heading' && b.level === 2"><LegalInline :parts="b.children" /></h2>
      <h3 v-else-if="b.type === 'heading' && b.level === 3"><LegalInline :parts="b.children" /></h3>
      <p v-else-if="b.type === 'paragraph'"><LegalInline :parts="b.children" /></p>
      <ul v-else-if="b.type === 'ul'">
        <li v-for="(item, j) in b.items" :key="j"><LegalInline :parts="item" /></li>
      </ul>
      <ol v-else-if="b.type === 'ol'">
        <li v-for="(item, j) in b.items" :key="j"><LegalInline :parts="item" /></li>
      </ol>
      <div v-else-if="b.type === 'table'" class="table-scroll" role="region" tabindex="0" :aria-label="t.legal.tableLabel">
        <table>
          <thead>
            <tr><th v-for="(h, j) in b.header" :key="j" scope="col"><LegalInline :parts="h" /></th></tr>
          </thead>
          <tbody>
            <tr v-for="(row, j) in b.rows" :key="j">
              <td v-for="(cell, k) in row" :key="k"><LegalInline :parts="cell" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <blockquote v-else-if="b.type === 'blockquote'">
        <LegalText :blocks="b.blocks" :lang="lang" />
      </blockquote>
      <p v-else-if="b.type === 'updated' && version" class="version">{{ versionText(version) }}</p>
    </template>
  </article>
</template>

<style scoped>
.legal-text { max-width: 100%; }
.legal-text :is(h1, h2, h3, p, ul, ol, blockquote) { max-width: var(--w-text); }
.legal-text h2 { margin-top: var(--s6); }
.legal-text h3 { margin-top: var(--s5); }
.legal-text p, .legal-text ul, .legal-text ol { margin: 0 0 var(--s4); }
.legal-text li { margin-bottom: var(--s2); }
.legal-text ul, .legal-text ol { padding-left: var(--s5); }
.legal-text code { font-size: 0.9em; overflow-wrap: anywhere; }
.version { color: var(--muted); font-size: var(--fs-small); margin-top: var(--s6); }

/* The consent boxes: a soft blue block (the ☐ is part of the text, not a form control) */
.legal-text blockquote {
  margin: 0 0 var(--s4);
  padding: var(--s3) var(--s4);
  border-radius: var(--card-radius);
  background: var(--primary-soft);
}
.legal-text blockquote :deep(p) { margin: 0; }

/* Tables scroll sideways on phones; the region can be reached with the keyboard. On a surface, no lines. */
.table-scroll { overflow-x: auto; margin: 0 0 var(--s5); background: var(--card-bg); border-radius: var(--card-radius); padding: var(--s2); }
.table-scroll table { border-collapse: separate; border-spacing: 0; width: 100%; min-width: var(--w-table-min); font-size: var(--fs-text); }
.table-scroll th, .table-scroll td { text-align: left; vertical-align: top; padding: var(--s2) var(--s3); }
.table-scroll tbody tr:nth-child(even) td { background: var(--sunk); }
.table-scroll tbody td:first-child { border-radius: var(--radius) 0 0 var(--radius); }
.table-scroll tbody td:last-child { border-radius: 0 var(--radius) var(--radius) 0; }
.table-scroll th { color: var(--faint); font-size: var(--fs-small); font-weight: var(--fw-label); white-space: nowrap; }
</style>
