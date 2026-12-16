<script setup lang="ts">
/* ID photo: frame one photo, then tile copies on a 4×6 in sheet at 300 dpi. Ported from the 4R print tools page. */
const { data, makeLine, itemById } = useShop()
const { openNew } = useOrderModal()
const { calKey, applyCal } = useCalibration()
const { url, update, getBlob } = useSheetPreview()
const { toast } = useToast()

// Packages link to the price menu, so prices stay in one place
const PK = [{ n: 'Standard', q: 4, svc: 'id-std', rm: 15 }, { n: 'Double', q: 8, svc: 'id-dbl', rm: 25 }]
const pkgs = computed(() => PK.map(p => ({ ...p, rm: data.value.services.find(s => s.id === p.svc)?.price ?? p.rm })))
const PRESETS = [
  { k: '1in', n: '1 inch · 25×32', w: 25, h: 32 },
  { k: 'pp', n: 'Passport MY · 35×50', w: 35, h: 50 },
  { k: '2in', n: '2 inch · 35×45', w: 35, h: 45 },
  { k: 'c', n: 'Custom' },
]
const st = reactive({ p: '1in', w: 25, h: 32, margin: 0, gap: 0, marks: true, orient: 'auto', limit: 4, zoom: 1, ox: 0, oy: 0 })
try { const s = JSON.parse(localStorage.getItem('id4r3') || '{}'); for (const k of ['p', 'w', 'h', 'margin', 'gap', 'marks', 'orient', 'limit'] as const) if (k in s) (st as any)[k] = s[k] } catch {}

// Sample silhouette until a photo is uploaded
const sample = document.createElement('canvas'); sample.width = 600; sample.height = 800
{ const c = sample.getContext('2d')!; c.fillStyle = '#fff'; c.fillRect(0, 0, 600, 800); c.fillStyle = '#b9c2cc'
  c.beginPath(); c.ellipse(300, 330, 150, 190, 0, 0, Math.PI * 2); c.fill()
  c.beginPath(); c.moveTo(40, 800); c.quadraticCurveTo(60, 560, 300, 540); c.quadraticCurveTo(540, 560, 560, 800); c.fill()
  c.fillStyle = '#9aa5b1'; c.fillRect(255, 480, 90, 90) }
const img = shallowRef<HTMLCanvasElement | HTMLImageElement>(sample)
const isSample = computed(() => img.value === sample)
const note = ref('')

function clampOff() {
  const r = st.h / st.w, iw = img.value.width, ih = img.value.height, s = Math.max(1 / iw, r / ih) * st.zoom
  const mx = Math.max(0, (iw * s - 1) / 2), my = Math.max(0, (ih * s - r) / (2 * r))
  st.ox = Math.min(mx, Math.max(-mx, st.ox)); st.oy = Math.min(my, Math.max(-my, st.oy))
}
function drawPhoto(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const iw = img.value.width, ih = img.value.height, s = Math.max(w / iw, h / ih) * st.zoom, dw = iw * s, dh = ih * s
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h)
  ctx.drawImage(img.value, x + (w - dw) / 2 + st.ox * w, y + (h - dh) / 2 + st.oy * h, dw, dh); ctx.restore()
}
const cropC = ref<HTMLCanvasElement | null>(null)
function drawCrop() {
  const cc = cropC.value; if (!cc) return
  const cx = cc.getContext('2d')!, W = 340, H = Math.round(W * st.h / st.w)
  cc.width = W; cc.height = H; cc.style.height = (170 * st.h / st.w) + 'px'
  drawPhoto(cx, 0, 0, W, H); cx.setLineDash([8, 6]); cx.lineWidth = 2; cx.strokeStyle = '#d6006e'
  const top = H * 0.1, chin = H * 0.1 + H * 0.72
  for (const y of [top, chin]) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke() }
  cx.strokeStyle = 'rgba(0,147,211,.8)'; cx.beginPath(); cx.moveTo(W / 2, 0); cx.lineTo(W / 2, H); cx.stroke(); cx.setLineDash([])
}
function layout() {
  const w = st.w, h = st.h, g = st.gap, m = st.margin
  const fit = (W: number, H: number) => ({ W, H, cols: Math.max(0, Math.floor((W - 2 * m + g) / (w + g))), rows: Math.max(0, Math.floor((H - 2 * m + g) / (h + g))) })
  const P = fit(101.6, 152.4), L = fit(152.4, 101.6)
  const o = st.orient === 'portrait' ? P : st.orient === 'landscape' ? L : (L.cols * L.rows > P.cols * P.rows ? L : P)
  return { ...o, w, h, g, land: o === L }
}
const out = document.createElement('canvas'), ox = out.getContext('2d')!
const count = ref(0), max = ref(0), land = ref(false)
function render() {
  clampOff(); drawCrop()
  const L = layout()
  out.width = px(L.W); out.height = px(L.H); ox.fillStyle = '#fff'; ox.fillRect(0, 0, out.width, out.height)
  const mx = L.cols * L.rows, nn = st.limit > 0 ? Math.min(st.limit, mx) : mx
  let k = 0; const boxes: [number, number, number, number][] = []
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    if (k++ >= nn) break
    const x = st.margin + c * (L.w + L.g), y = st.margin + r * (L.h + L.g)
    const b: [number, number, number, number] = [px(x), px(y), px(x + L.w) - px(x), px(y + L.h) - px(y)]; boxes.push(b); drawPhoto(ox, ...b)
  }
  if (st.marks) { ox.strokeStyle = '#6b7077'; ox.lineWidth = 2; for (const b of boxes) ox.strokeRect(b[0] + 1, b[1] + 1, b[2] - 2, b[3] - 2) }
  count.value = nn; max.value = mx; land.value = L.land
  applyCal(out); update(out)
  try { const { zoom, ox: _x, oy: _y, ...keep } = st; localStorage.setItem('id4r3', JSON.stringify(keep)) } catch {}
}
const pk = computed(() => pkgs.value.find(p => p.q === st.limit))

function pickPreset(k: string) {
  st.p = k; const p = PRESETS.find(p => p.k === k)!
  if (p.w) { st.w = p.w; st.h = p.h! }
  st.limit = PK[0]!.q
}
const clampNum = (v: unknown, lo: number, hi: number, d: number) => { const x = parseFloat(String(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d }
function setNum(k: 'w' | 'h' | 'limit' | 'margin' | 'gap', v: string, lo: number, hi: number) { const x = parseFloat(v); if (Number.isFinite(x)) st[k] = clampNum(x, lo, hi, st[k]) }
function resetFrame() { st.zoom = 1; st.ox = 0; st.oy = 0 }

let drag: { x: number; y: number } | null = null
function pdown(e: PointerEvent) { drag = { x: e.clientX, y: e.clientY }; cropC.value!.setPointerCapture(e.pointerId); cropC.value!.style.cursor = 'grabbing' }
function pmove(e: PointerEvent) {
  if (!drag) return; const r = cropC.value!.getBoundingClientRect()
  st.ox += (e.clientX - drag.x) / r.width; st.oy += (e.clientY - drag.y) / r.height; drag = { x: e.clientX, y: e.clientY }
}
function pend() { drag = null; if (cropC.value) cropC.value.style.cursor = 'grab' }

function onFile(e: Event) {
  const input = e.target as HTMLInputElement, f = input.files?.[0]; if (!f) return
  const im = new Image()
  im.onload = () => { img.value = im; resetFrame(); note.value = '' }
  im.onerror = () => { note.value = 'That file could not be opened as an image. Try a JPG or PNG.' }
  im.src = URL.createObjectURL(f); input.value = ''
}
function download() {
  const b = getBlob(); if (!b) return
  saveBlob(b, `ID photo ${st.w}x${st.h}mm 4R.jpg`); toast('Saved. Print at 4×6 in, actual size.')
}
function recordSale() {
  const p = pk.value
  if (p && data.value.services.some(s => s.id === p.svc)) return openNew([p.svc])
  const paper = itemById('4r-230p')
  openNew([makeLine(null, 1, {
    name: `ID photo ${st.w}×${st.h} mm (${count.value} pcs)`, unitPrice: p?.rm ?? 0,
    materials: paper ? [{ itemId: paper.id, name: paper.name, unit: paper.unit, qty: 1, unitCost: paper.packSize ? paper.packCost / paper.packSize : 0 }] : [],
  })])
}

watch(() => [st.p, st.w, st.h, st.margin, st.gap, st.marks, st.orient, st.limit, st.zoom, st.ox, st.oy, img.value, calKey.value], render)
onMounted(render)
</script>

<template>
  <div class="page">
    <ToolHeader title="ID photo" intro="Frame the face once, then tile copies on a 4×6 in sheet at 300 dpi." />
    <div class="tool">
      <section class="tray" aria-label="Sheet preview">
        <img v-if="url" :src="url" alt="4R print sheet preview">
        <div class="stat"><span><b class="tnum">{{ count }}</b> copies</span><span class="muted">{{ pk ? rm(pk.rm) + ' · ' : '' }}{{ land ? 'landscape' : 'portrait' }} · {{ st.w }} × {{ st.h }} mm</span></div>
        <p v-if="isSample || note" class="small center">{{ note || "Showing a sample silhouette. Upload the customer's photo." }}</p>
      </section>

      <div class="steps">
        <section class="card card-pad step">
          <h2><i>1</i>Photo and framing</h2>
          <div class="btns">
            <label class="btn btn-primary" for="idfile">Upload photo</label><input id="idfile" type="file" accept="image/*" hidden @change="onFile">
            <button class="btn" type="button" @click="resetFrame">Reset framing</button>
          </div>
          <div class="crop">
            <canvas ref="cropC" class="cropc" @pointerdown="pdown" @pointermove="pmove" @pointerup="pend" @pointercancel="pend" />
            <div class="field"><span>Zoom</span><input v-model.number="st.zoom" type="range" min="1" max="4" step="0.01"><p class="small">Drag the photo to move it. Fit the top of the head and the chin between the dashed lines.</p></div>
          </div>
        </section>

        <section class="card card-pad step">
          <h2><i>2</i>Photo size</h2>
          <div class="chips" role="radiogroup" aria-label="Photo size">
            <button v-for="p in PRESETS" :key="p.k" type="button" class="chip" role="radio" :aria-checked="st.p === p.k" @click="pickPreset(p.k)">{{ p.n }}</button>
          </div>
          <div v-if="st.p === 'c'" class="grid-2">
            <label class="field"><span>Width (mm)</span><input class="input" type="number" min="10" max="90" step="0.5" :value="st.w" @input="setNum('w', ($event.target as HTMLInputElement).value, 10, 90)"></label>
            <label class="field"><span>Height (mm)</span><input class="input" type="number" min="10" max="140" step="0.5" :value="st.h" @input="setNum('h', ($event.target as HTMLInputElement).value, 10, 140)"></label>
          </div>
        </section>

        <section class="card card-pad step">
          <h2><i>3</i>Sheet layout</h2>
          <div class="chips" role="radiogroup" aria-label="Package">
            <button v-for="p in pkgs" :key="p.n" type="button" class="chip" role="radio" :aria-checked="st.limit === p.q" @click="st.limit = p.q">{{ p.n }} · {{ p.q }} pcs · {{ rm(p.rm) }}</button>
          </div>
          <p class="small">Max {{ max }} on this sheet. Package prices come from the Price menu.</p>
          <div class="grid-2">
            <label class="field"><span>Orientation</span><select v-model="st.orient" class="select"><option value="auto">Auto (most copies)</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
            <label class="field"><span>Copies (0 = fill sheet)</span><input class="input" type="number" min="0" max="60" step="1" :value="st.limit" @input="setNum('limit', ($event.target as HTMLInputElement).value, 0, 60)"></label>
            <label class="field"><span>Edge margin (mm)</span><input class="input" type="number" min="0" max="15" step="0.5" :value="st.margin" @input="setNum('margin', ($event.target as HTMLInputElement).value, 0, 15)"></label>
            <label class="field"><span>Gap between photos (mm)</span><input class="input" type="number" min="0" max="10" step="0.5" :value="st.gap" @input="setNum('gap', ($event.target as HTMLInputElement).value, 0, 10)"></label>
          </div>
          <label class="check"><input v-model="st.marks" type="checkbox">Cut border</label>
        </section>

        <section class="card card-pad step">
          <h2><i>4</i>Save, print and record</h2>
          <div class="btns">
            <button class="btn btn-primary" type="button" :disabled="!url" @click="download"><Icon name="download" />Download 4R JPG</button>
            <button class="btn" type="button" @click="recordSale"><Icon name="plus" />Record sale</button>
          </div>
          <ul class="tips small">
            <li>The file is exactly 4×6 in at 300 dpi (1200 × 1800 px).</li>
            <li>Print on 4R paper at actual size (100%). Turn off "fit to page" or crop-to-fill.</li>
            <li>Print borderless: the sheet has no edge margin or gaps, and each photo has a thin border to cut along.</li>
            <li>Borderless printing can enlarge the image slightly. Do one test print, measure a photo, then set the borderless scale fix above.</li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.crop { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; align-items: center; }
@media (max-width: 420px) { .crop { grid-template-columns: minmax(0, 1fr); justify-items: center; } }
.cropc { width: 170px; touch-action: none; cursor: grab; border-radius: 4px; box-shadow: 0 0 0 1px var(--line); background: #fff; }
.crop .field { gap: 8px; }
</style>
