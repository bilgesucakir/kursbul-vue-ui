<script setup lang="ts">
/**
 * Yardım (docs/tabs/panel-help.md): the user guide of the kurum panel, only for signed-in kurum accounts (owner, 2026-12-27).
 * For now only the topics; each gets its steps and screenshots later.
 */
import PageHeader from '@/components/panel/PageHeader.vue'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'

usePageTitle(() => t.help.title)
</script>

<template>
  <PageHeader :title="t.help.title" :lead="t.help.lead" />
  <p class="muted" data-test="help-soon">{{ t.help.soon }}</p>
  <section aria-labelledby="help-guides">
    <h2 id="help-guides">{{ t.help.guidesTitle }}</h2>
    <ol class="surface topics" data-test="help-topics">
      <li v-for="g in t.help.guides" :key="g.title">
        <h3>{{ g.title }}</h3>
        <p class="muted">{{ g.text }}</p>
      </li>
    </ol>
  </section>
  <section aria-labelledby="help-faq">
    <h2 id="help-faq">{{ t.help.faqTitle }}</h2>
    <p class="muted">{{ t.help.faqSoon }}</p>
  </section>
</template>

<style scoped>
.topics { display: grid; gap: var(--s4); margin: 0; padding: var(--s5); padding-inline-start: var(--s7); }
.topics h3 { margin: 0; font-size: inherit; font-weight: var(--fw-strong); }
.topics p { margin: var(--s1) 0 0; }
</style>
