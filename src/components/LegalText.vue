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
  /** The page shows the title (the text's first h1) in its own band: leave it out here. */
  hideTitle?: boolean
}>()
</script>

<template>
  <article class="legal-text" :lang="lang">
    <template v-for="(b, i) in blocks" :key="i">
      <h1 v-if="b.type === 'heading' && b.level === 1 && !hideTitle"><LegalInline :parts="b.children" /></h1>
      <template v-else-if="b.type === 'heading' && b.level === 1" />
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
/* Design 3.0, serious: ink on white, one blue accent (the bar before each h2), no type colours. */
.legal-text { max-width: 100%; color: var(--d3-ink); font-weight: var(--fw-regular); line-height: var(--lh-text); }
.legal-text h1 { margin: 0 0 var(--s5); font-size: var(--d3-fs-h2); font-weight: 800; line-height: var(--lh-heading); }
.legal-text h2 { display: flex; align-items: flex-start; gap: var(--s3); margin: var(--s7) 0 var(--s3); font-size: var(--d3-fs-row); font-weight: 800; line-height: var(--lh-heading); }
.legal-text h2::before { content: ''; flex: none; width: var(--s1); align-self: stretch; border-radius: var(--s1); background: var(--d3-action); }
.legal-text > h2:first-child { margin-top: 0; }
.legal-text h3 { margin: var(--s5) 0 var(--s2); font-size: var(--fs-text); font-weight: 800; line-height: var(--lh-heading); }
.legal-text p, .legal-text ul, .legal-text ol { margin: 0 0 var(--s4); }
.legal-text li { margin-bottom: var(--s2); }
.legal-text li::marker { color: var(--d3-muted); }
.legal-text ul, .legal-text ol { padding-left: var(--s5); }
.legal-text strong { font-weight: 700; }
.legal-text code { font-size: 0.9em; overflow-wrap: anywhere; }
.legal-text :deep(a) { color: var(--d3-link); text-decoration: underline; text-underline-offset: 0.15em; }
.legal-text :deep(a:hover) { color: var(--d3-action-hover); }
.legal-text :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-focus); outline-offset: var(--ring-offset); border-radius: var(--s1); }
.version { color: var(--d3-muted); font-size: var(--fs-small); margin-top: var(--s6); padding-top: var(--s4); }

/* The consent boxes: a soft blue block (the ☐ is part of the text, not a form control) */
.legal-text blockquote {
  margin: 0 0 var(--s4);
  padding: var(--s3) var(--s4);
  border-radius: var(--d3-radius-card);
  background: var(--d3-action-soft);
}
.legal-text blockquote :deep(p) { margin: 0; }

/* Tables scroll sideways on phones; the region can be reached with the keyboard. Quiet field-coloured block, no lines. */
.table-scroll { overflow-x: auto; margin: 0 0 var(--s5); background: var(--d3-field); border-radius: var(--d3-radius-card); padding: var(--s2); }
.table-scroll table { border-collapse: separate; border-spacing: 0; width: 100%; min-width: var(--w-table-min); font-size: var(--fs-small); line-height: var(--lh); }
.table-scroll th, .table-scroll td { text-align: left; vertical-align: top; padding: var(--s2) var(--s3); }
.table-scroll tbody tr:nth-child(odd) td { background: var(--d3-surface); }
.table-scroll tbody td:first-child { border-radius: var(--d3-radius-control) 0 0 var(--d3-radius-control); }
.table-scroll tbody td:last-child { border-radius: 0 var(--d3-radius-control) var(--d3-radius-control) 0; }
.table-scroll th { color: var(--d3-muted); font-weight: 800; white-space: nowrap; }
</style>
