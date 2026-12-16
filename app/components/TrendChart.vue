<script setup lang="ts">
export interface TrendPoint { key: string; label: string; long: string; sales: number; profit: number; orders: number }
const props = defineProps<{ points: TrendPoint[] }>()

const SERIES = [
  { key: 'sales' as const, name: 'Sales', color: 'var(--series-1)' },
  { key: 'profit' as const, name: 'Nett profit', color: 'var(--series-2)' },
]
const box = ref<HTMLElement | null>(null)
const W = ref(640)
const H = 240
const M = { t: 26, r: 84, b: 28, l: 52 }
let ro: ResizeObserver | null = null
onMounted(() => { ro = new ResizeObserver(([e]) => { W.value = Math.max(280, e!.contentRect.width) }); ro.observe(box.value!) })
onBeforeUnmount(() => ro?.disconnect())

const narrow = computed(() => W.value < 480)
const mr = computed(() => (narrow.value ? 12 : M.r))
const iw = computed(() => W.value - M.l - mr.value)
const ih = H - M.t - M.b

function niceStep(range: number, count: number) {
  const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}
const scale = computed(() => {
  const vals = props.points.flatMap(p => [p.sales, p.profit])
  let lo = Math.min(0, ...vals), hi = Math.max(10, ...vals)
  const step = niceStep(hi - lo, 4)
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step
  const ticks: number[] = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { lo, hi, ticks }
})
const x = (i: number) => M.l + (props.points.length <= 1 ? iw.value / 2 : (i * iw.value) / (props.points.length - 1))
const y = (v: number) => M.t + ih - ((v - scale.value.lo) / (scale.value.hi - scale.value.lo || 1)) * ih
const path = (k: 'sales' | 'profit') => props.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('')

// x labels: show about 6, always the last
const xLabels = computed(() => {
  const n = props.points.length, every = Math.max(1, Math.ceil(n / (narrow.value ? 4 : 7)))
  return props.points.map((p, i) => ({ i, label: p.label })).filter(({ i }) => (n - 1 - i) % every === 0)
})
// end labels, nudged apart if they would overlap
const ends = computed(() => {
  const last = props.points[props.points.length - 1]; if (!last) return []
  const ys = SERIES.map(s => ({ ...s, y: y(last[s.key]), v: last[s.key] }))
  if (Math.abs(ys[0]!.y - ys[1]!.y) < 16) { const mid = (ys[0]!.y + ys[1]!.y) / 2, up = ys[0]!.y <= ys[1]!.y ? 0 : 1; ys[up]!.y = mid - 8; ys[1 - up]!.y = mid + 8 }
  return ys
})

const hover = ref<number | null>(null)
function onMove(e: PointerEvent) {
  const r = (e.currentTarget as SVGElement).getBoundingClientRect()
  const px = e.clientX - r.left, n = props.points.length
  hover.value = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((px - M.l) / iw.value) * (n - 1))))
}
function onKey(e: KeyboardEvent) {
  const n = props.points.length; if (!n) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    const cur = hover.value ?? n - 1
    hover.value = Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)))
  } else if (e.key === 'Escape') hover.value = null
}
const tip = computed(() => {
  if (hover.value == null) return null
  const p = props.points[hover.value]; if (!p) return null
  const left = x(hover.value), flip = left > W.value - 190
  return { p, style: { left: (flip ? left - 12 : left + 12) + 'px', top: M.t + 'px', transform: flip ? 'translateX(-100%)' : 'none' } }
})
const tableView = ref(false)
defineExpose({ tableView })
</script>

<template>
  <div class="trend">
    <div class="legend" aria-hidden="true">
      <span v-for="s in SERIES" :key="s.key"><i :style="{ background: s.color }" />{{ s.name }}</span>
      <button class="btn btn-ghost btn-sm tbtn" type="button" :aria-pressed="tableView" @click="tableView = !tableView">{{ tableView ? 'Chart' : 'Table' }}</button>
    </div>
    <div v-show="!tableView" ref="box" class="plot">
      <svg :width="W" :height="H" role="img" tabindex="0" aria-label="Sales and nett profit over time. Use left and right arrow keys to read values."
           @pointermove="onMove" @pointerleave="hover = null" @keydown="onKey" @blur="hover = null">
        <g class="grid">
          <template v-for="t in scale.ticks" :key="t">
            <line :x1="M.l" :x2="W - mr" :y1="y(t)" :y2="y(t)" :class="{ zero: t === 0 }" />
            <text :x="M.l - 8" :y="y(t)" dy="0.32em" text-anchor="end">{{ rmShort(t).replace('RM ', '') }}</text>
          </template>
          <text v-for="l in xLabels" :key="l.i" :x="x(l.i)" :y="H - 8" text-anchor="middle">{{ l.label }}</text>
        </g>
        <line v-if="hover != null" class="cross" :x1="x(hover)" :x2="x(hover)" :y1="M.t" :y2="M.t + ih" />
        <path v-for="s in SERIES" :key="s.key" :d="path(s.key)" class="line" :style="{ stroke: s.color }" />
        <template v-if="hover != null">
          <circle v-for="s in SERIES" :key="s.key" :cx="x(hover)" :cy="y(points[hover]![s.key])" r="4.5" class="dot" :style="{ fill: s.color }" />
        </template>
        <template v-if="!narrow">
          <text v-for="e in ends" :key="e.key" :x="W - mr + 8" :y="e.y" dy="0.32em" class="end">{{ e.name }}</text>
        </template>
        <text class="unit" :x="M.l - 8" y="10" text-anchor="end">RM</text>
      </svg>
      <div v-if="tip" class="tip" :style="tip.style">
        <div class="tip-h">{{ tip.p.long }}</div>
        <div v-for="s in SERIES" :key="s.key" class="tip-r"><i :style="{ background: s.color }" /><b>{{ rm(tip.p[s.key]) }}</b><span>{{ s.name }}</span></div>
        <div class="tip-r"><i class="none" /><b>{{ tip.p.orders }}</b><span>{{ tip.p.orders === 1 ? 'order' : 'orders' }}</span></div>
      </div>
    </div>
    <div v-if="tableView" class="table-wrap">
      <table class="t">
        <thead><tr><th>Period</th><th class="r">Orders</th><th class="r">Sales</th><th class="r">Nett profit</th></tr></thead>
        <tbody><tr v-for="p in [...points].reverse()" :key="p.key"><td>{{ p.long }}</td><td class="r">{{ p.orders }}</td><td class="r">{{ rm(p.sales) }}</td><td class="r">{{ rm(p.profit) }}</td></tr></tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.trend { display: grid; gap: 8px; }
.legend { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; font-size: 12.5px; font-weight: 550; color: var(--ink-2); }
.legend i, .tip-r i { display: inline-block; width: 14px; height: 2px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }
.tbtn { margin-left: auto; }
.plot { position: relative; min-width: 0; }
svg { display: block; overflow: visible; touch-action: pan-y; }
svg:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; border-radius: 4px; }
.grid line { stroke: var(--line); stroke-width: 1; shape-rendering: crispEdges; }
.grid line.zero { stroke: var(--line-strong); }
.grid text, .unit { fill: var(--ink-3); font-size: 11.5px; font-variant-numeric: tabular-nums; }
.line { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.cross { stroke: var(--ink-3); stroke-width: 1; shape-rendering: crispEdges; }
.dot { stroke: var(--surface); stroke-width: 2; }
.end { fill: var(--ink-2); font-size: 12px; font-weight: 550; }
.tip { position: absolute; pointer-events: none; background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-2); padding: 8px 10px; font-size: 12.5px; min-width: 160px; display: grid; gap: 3px; z-index: 2; }
.tip-h { font-size: 11.5px; font-weight: 600; color: var(--ink-3); margin-bottom: 2px; }
.tip-r { display: flex; align-items: center; gap: 6px; color: var(--ink-2); }
.tip-r b { color: var(--ink); font-variant-numeric: tabular-nums; font-weight: 650; }
.tip-r i.none { background: transparent; }
</style>
