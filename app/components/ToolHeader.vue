<script setup lang="ts">
defineProps<{ title: string; intro: string }>()
const { cal, adj, applyCal } = useCalibration()
const { toast } = useToast()
// Helper: work the fixes out from a printed test sheet
const meas = reactive({ b80: null as number | null, b100: null as number | null, top: null as number | null, bottom: null as number | null, left: null as number | null, right: null as number | null })
const r1 = (v: number) => Math.round(v * 10) / 10
const newScale = computed(() => {
  const k = [meas.b80 ? 80 / meas.b80 : 0, meas.b100 ? 100 / meas.b100 : 0].filter(Boolean)
  return k.length ? r1(cal.value * (k.reduce((a, b) => a + b, 0) / k.length)) : null
})
const newDx = computed(() => (meas.left != null && meas.right != null ? r1((adj.value.dx || 0) + (meas.left - meas.right) / 2) : null))
const newDy = computed(() => (meas.top != null && meas.bottom != null ? r1((adj.value.dy || 0) + (meas.top - meas.bottom) / 2) : null))
function applyMeasured() {
  if (newScale.value) cal.value = Math.min(110, Math.max(85, newScale.value))
  if (newDx.value != null) adj.value.dx = newDx.value
  if (newDy.value != null) adj.value.dy = newDy.value
  Object.assign(meas, { b80: null, b100: null, top: null, bottom: null, left: null, right: null })
  toast('Printer calibration updated')
}
function downloadTest() {
  const cv = calibrationSheet(); applyCal(cv)
  cv.toBlob(b => { if (b) saveBlob(b, '4R calibration test.jpg') }, 'image/jpeg', 0.95)
}
const summary = computed(() => [`${cal.value}%`, adj.value.margin ? `margin ${adj.value.margin} mm` : '', adj.value.dx || adj.value.dy ? `shift ${adj.value.dx || 0}, ${adj.value.dy || 0} mm` : ''].filter(Boolean).join(' · '))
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
    <summary><span class="label">Printer calibration (borderless)</span><span class="tag tnum">{{ summary }}</span></summary>
    <div class="cal-body">
      <div class="cal-fields">
        <label class="field"><span>Scale (%)</span><input v-model.number="cal" class="input" type="number" min="85" max="110" step="0.1"></label>
        <label class="field"><span>Margin, all sides (mm)</span><input v-model.number="adj.margin" class="input" type="number" min="0" max="15" step="0.5"></label>
        <label class="field"><span>Shift right (mm)</span><input v-model.number="adj.dx" class="input" type="number" min="-10" max="10" step="0.5"></label>
        <label class="field"><span>Shift down (mm)</span><input v-model.number="adj.dy" class="input" type="number" min="-10" max="10" step="0.5"></label>
      </div>
      <div class="calc">
        <div class="calc-h"><span class="label">Work it out from a test print</span><button class="btn btn-sm" type="button" @click="downloadTest"><Icon name="download" />4R calibration test.jpg</button></div>
        <p class="small">Print the test sheet borderless at 100% (it already includes the settings above). Measure both bars, and on each edge ruler read the first mm mark you can see (that's how much was cut off).</p>
        <div class="calc-grid">
          <label class="field"><span>80 mm bar measures</span><input v-model.number="meas.b80" class="input" type="number" step="0.5" placeholder="mm"></label>
          <label class="field"><span>100 mm bar measures</span><input v-model.number="meas.b100" class="input" type="number" step="0.5" placeholder="mm"></label>
          <label class="field"><span>Cut off top</span><input v-model.number="meas.top" class="input" type="number" step="0.5" placeholder="mm"></label>
          <label class="field"><span>Cut off bottom</span><input v-model.number="meas.bottom" class="input" type="number" step="0.5" placeholder="mm"></label>
          <label class="field"><span>Cut off left</span><input v-model.number="meas.left" class="input" type="number" step="0.5" placeholder="mm"></label>
          <label class="field"><span>Cut off right</span><input v-model.number="meas.right" class="input" type="number" step="0.5" placeholder="mm"></label>
        </div>
        <div class="calc-h">
          <span class="small">New values: scale {{ newScale ?? cal }}%, shift right {{ newDx ?? adj.dx }} mm, shift down {{ newDy ?? adj.dy }} mm</span>
          <button class="btn btn-sm btn-primary" type="button" :disabled="newScale == null && newDx == null && newDy == null" @click="applyMeasured">Use these</button>
        </div>
      </div>
      <p class="small">Borderless printing enlarges the sheet about 4–6% and the paper lands slightly off-centre. Scale shrinks it back (correct size ÷ measured size × 100), Shift balances the off-centre feed ((right white − left white) ÷ 2, (bottom white − top white) ÷ 2). Expect about ±1 mm between prints. Calibrate again when you change paper. In the print dialog use 4×6 borderless at 100%, never scale to fit, and don't correct there too. Margin adds white space on every edge so nothing gets cut off by the printer. Shift moves the whole print if it comes out off-centre (use minus numbers for left or up). All of these apply to both tools and are remembered on this device.</p>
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
.cal-body { display: grid; gap: 12px; padding: 0 14px 14px; }
.cal-fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 720px) { .cal-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.calc { display: grid; gap: 10px; padding: 12px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface-2); }
.calc-h { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.calc-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
@media (max-width: 900px) { .calc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
