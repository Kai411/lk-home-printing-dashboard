<script setup lang="ts">
import type { Printer } from '~/composables/useShop'
defineProps<{ printer: Printer; compact?: boolean }>()
const INK: Record<string, string> = {
  black: 'var(--ink-black)', 'photo black': 'var(--ink-black)', 'matte black': 'var(--ink-black)', k: 'var(--ink-black)', bk: 'var(--ink-black)',
  c: 'oklch(70% 0.13 220)', m: 'oklch(60% 0.22 350)', y: 'oklch(85% 0.16 95)',
  cyan: 'oklch(70% 0.13 220)', magenta: 'oklch(60% 0.22 350)', yellow: 'oklch(85% 0.16 95)',
  'light cyan': 'oklch(82% 0.08 220)', 'light magenta': 'oklch(78% 0.12 350)', grey: 'oklch(65% 0 0)', gray: 'oklch(65% 0 0)',
  red: 'oklch(58% 0.2 27)', blue: 'oklch(55% 0.16 260)', green: 'oklch(60% 0.14 150)',
}
const inkColour = (c: string) => INK[c.trim().toLowerCase()] || 'var(--ink-3)'
const state = (l: number, low: number) => (l <= 0 ? 'out' : l <= low ? 'low' : 'ok')
const ago = (iso: string) => {
  if (!iso) return 'Not checked yet'
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 60) return 'Checked ' + (m <= 1 ? 'just now' : `${m} min ago`)
  const d = Math.floor(m / 1440)
  return 'Checked ' + (d <= 0 ? `${Math.floor(m / 60)} h ago` : d === 1 ? 'yesterday' : `${d} days ago`)
}
</script>
<template>
  <div class="ps">
    <ul class="tanks">
      <li v-for="t in printer.tanks" :key="t.id" class="tank">
        <div class="tl">
          <span class="nm">{{ t.colour }}</span>
          <span class="status" :class="'st-' + state(t.level, t.lowAt)">{{ Math.round(t.level) }}%</span>
        </div>
        <div class="bar" role="meter" :aria-valuenow="t.level" aria-valuemin="0" aria-valuemax="100" :aria-label="`${t.colour} ink ${Math.round(t.level)}%`">
          <span :style="{ width: Math.max(0, Math.min(100, t.level)) + '%', background: inkColour(t.colour) }" />
          <i :style="{ left: t.lowAt + '%' }" :title="`Low at ${t.lowAt}%`" />
        </div>
      </li>
    </ul>
    <p class="small">{{ ago(printer.checkedAt) }}<template v-if="printer.ipp && printer.levelsReported"> · read from the printer</template><template v-if="printer.ipp && printer.online === false"> · printer offline</template></p>
  </div>
</template>
<style scoped>
.ps { --ink-black: oklch(30% 0.01 150); }
@media (prefers-color-scheme: dark) { .ps { --ink-black: oklch(62% 0.01 150); } }
.ps { display: grid; gap: 10px; }
.tanks { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.tl { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 5px; }
.nm { font-size: 13px; font-weight: 550; }
.bar { position: relative; height: 8px; border-radius: 99px; background: var(--surface-2); border: 1px solid var(--line); overflow: hidden; }
.bar span { position: absolute; inset: 0 auto 0 0; border-radius: 99px; transition: width 260ms var(--ease-out); }
.bar i { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ink-3); opacity: 0.6; }
</style>
