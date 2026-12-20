<script setup lang="ts">
/** A wrong address (Design 3.0): the navy band with the title and one line, the way back to the courses. */
import { RouterLink } from 'vue-router'
import CourtLines from '@/components/ui/CourtLines.vue'
import { t } from '@/i18n'
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <section class="not-found" data-test="not-found">
          <p class="code" aria-hidden="true">404</p>
          <h1>{{ t.notFound.title }}</h1>
          <p class="text">{{ t.notFound.text }}</p>
          <div class="actions">
            <RouterLink to="/courses" class="go" data-test="nf-search">{{ t.notFound.search }}</RouterLink>
            <RouterLink to="/" class="go quiet" data-test="nf-home">{{ t.notFound.home }}</RouterLink>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); min-height: 100%; }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s7) 0 calc(var(--s7) + var(--d3-h-stripe)); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.not-found { max-width: var(--w-text); }
.code { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; line-height: 1; color: var(--d3-type-music); letter-spacing: var(--d3-ls-h1); }
h1 { margin: var(--s3) 0 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.text { margin: var(--s4) 0 0; font-size: var(--d3-fs-lead); color: var(--d3-on-band-soft); }
.actions { display: flex; flex-wrap: wrap; gap: var(--s3); margin-top: var(--s5); }
.go { display: inline-flex; align-items: center; min-height: var(--target); padding: 0 var(--s5); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; text-decoration: none; }
.go:hover { background: var(--d3-action-hover); }
.go.quiet { background: var(--d3-glass-strong); color: var(--d3-on-band); }
.go.quiet:hover { background: var(--d3-glass-hover); }
.go:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
</style>
