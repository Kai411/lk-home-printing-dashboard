<script setup lang="ts">
defineProps<{ title: string; intro: string }>()
const { cal } = useCalibration()
const route = useRoute()
</script>
<template>
  <div class="page-head th">
    <div><div class="eyebrow">4R print tools</div><h1>{{ title }}</h1><p>{{ intro }}</p></div>
  </div>
  <nav class="tabs" aria-label="4R tools">
    <NuxtLink to="/tools/id-photo" :class="{ on: route.path === '/tools/id-photo' }">ID photo</NuxtLink>
    <NuxtLink to="/tools/photo-mix" :class="{ on: route.path === '/tools/photo-mix' }">Photo mix</NuxtLink>
  </nav>
  <details class="cal card">
    <summary><span class="label">Borderless scale fix</span><span class="tag tnum">{{ cal }}%</span></summary>
    <div class="cal-body">
      <label class="field"><span>Scale (%)</span><input v-model.number="cal" class="input" type="number" min="85" max="110" step="0.1"></label>
      <p class="small">Borderless printing enlarges the sheet. Print once, measure a photo, then enter correct size ÷ measured size × 100 (for example a 38.1 mm Photo mix frame measuring 40 mm → 95.3). Applies to both tools.</p>
    </div>
  </details>
</template>
<style scoped>
.th { margin-bottom: 16px; }
.cal { margin-bottom: 20px; }
.cal summary { display: flex; gap: 10px; align-items: center; padding: 10px 14px; cursor: pointer; list-style: none; }
.cal summary::-webkit-details-marker { display: none; }
.cal summary::after { content: ''; margin-left: auto; width: 8px; height: 8px; border-right: 1.6px solid var(--ink-3); border-bottom: 1.6px solid var(--ink-3); transform: rotate(45deg); transition: transform 150ms var(--ease-out); }
.cal[open] summary::after { transform: rotate(225deg); }
.cal-body { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 16px; align-items: end; padding: 0 14px 14px; }
@media (max-width: 520px) { .cal-body { grid-template-columns: minmax(0, 1fr); } }
</style>
