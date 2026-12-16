<script setup lang="ts">
/* Photo mix: up to 8 different photos on one 4R sheet, each in a white frame with cut lines. Ported from the 4R print tools page. */
const { data, makeLine, itemById } = useShop()
const { openNew } = useOrderModal()
const { calKey, applyCal } = useCalibration()
const { url, update, getBlob } = useSheetPreview()
const { toast } = useToast()

interface MixItem { id: number; img: HTMLImageElement; src: string; name: string; rot: number; fit: boolean }
const mx = reactive({ border: 3, cut: true, orient: 'auto', repeat: false })
try { Object.assign(mx, JSON.parse(localStorage.getItem('mix4r') || '{}')) } catch {}
const items = ref<MixItem[]>([])
let seq = 0
const note = ref('')
const pf = ref(true), cw = ref(38), ch = ref(51)

const out = document.createElement('canvas'), ctx = out.getContext('2d')!
function drawImg(it: MixItem, x: number, y: number, w: number, h: number, auto: boolean) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  const rot = ((auto ? 90 : 0) + it.rot) % 360, iw = it.img.width, ih = it.img.height, side = rot % 180 !== 0
  const bw = side ? h : w, bh = side ? w : h, s = it.fit ? Math.min(bw / iw, bh / ih) : Math.max(bw / iw, bh / ih)
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot * Math.PI / 180); ctx.drawImage(it.img, -iw * s / 2, -ih * s / 2, iw * s, ih * s); ctx.restore()
}
function render() {
  const list = items.value
  const portraitCount = list.filter(i => { const p = i.img.height >= i.img.width; return i.rot % 180 ? !p : p }).length
  pf.value = mx.orient === 'portrait' || (mx.orient === 'auto' && portraitCount >= list.length - portraitCount)
  const W = pf.value ? 152.4 : 101.6, H = pf.value ? 101.6 : 152.4, cols = pf.value ? 4 : 2, rows = pf.value ? 2 : 4
  cw.value = W / cols; ch.value = H / rows
  const b = mx.border
  out.width = px(W); out.height = px(H); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height)
  const seqList: MixItem[] = []
  for (let i = 0; i < 8; i++) { if (i < list.length) seqList.push(list[i]!); else if (mx.repeat && list.length) seqList.push(list[i % list.length]!) }
  seqList.forEach((it, i) => {
    const c = i % cols, r = Math.floor(i / cols), x = c * cw.value + b, y = r * ch.value + b, w = cw.value - 2 * b, h = ch.value - 2 * b
    if (w <= 0 || h <= 0) return
    const X = px(x), Y = px(y), ww = px(x + w) - X, hh = px(y + h) - Y
    const isP = it.img.height >= it.img.width; drawImg(it, X, Y, ww, hh, isP !== (hh >= ww))
  })
  if (mx.cut) {
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 2; ctx.beginPath()
    for (let c = 1; c < cols; c++) { const X = px(c * cw.value); ctx.moveTo(X, 0); ctx.lineTo(X, out.height) }
    for (let r = 1; r < rows; r++) { const Y = px(r * ch.value); ctx.moveTo(0, Y); ctx.lineTo(out.width, Y) }
    ctx.stroke()
  }
  applyCal(out); update(out)
  try { localStorage.setItem('mix4r', JSON.stringify(mx)) } catch {}
}

function onFiles(e: Event) {
  const input = e.target as HTMLInputElement, fs = [...(input.files || [])]; input.value = ''
  for (const f of fs) {
    const src = URL.createObjectURL(f), im = new Image()
    im.onload = () => { items.value.push({ id: ++seq, img: markRaw(im), src, name: f.name, rot: 0, fit: false }); note.value = '' }
    im.onerror = () => { URL.revokeObjectURL(src); note.value = `${f.name} could not be opened as an image.` }
    im.src = src
  }
}
function move(i: number) { const a = items.value; a.splice(i - 1, 0, a.splice(i, 1)[0]!) }
function remove(i: number) { URL.revokeObjectURL(items.value[i]!.src); items.value.splice(i, 1) }
function clearAll() { for (const it of items.value) URL.revokeObjectURL(it.src); items.value = [] }
onBeforeUnmount(clearAll)

const hint = computed(() => note.value || (items.value.length > 8 ? 'Only the first 8 photos fit on the sheet.' : items.value.length ? 'Empty spaces print white.' : 'Add photos. Empty spaces print white.'))
function download() { const b = getBlob(); if (!b) return; saveBlob(b, 'Photo mix 4R.jpg'); toast('Saved. Print borderless at 4×6 in, then cut along the lines.') }

// Record sale: use a "Photo mix" service from the price menu if there is one, else a custom line using one 4R sheet
const mixService = computed(() => data.value.services.find(s => /photo mix/i.test(s.name)))
function recordSale() {
  if (mixService.value) return openNew([mixService.value.id])
  const paper = itemById('4r-230p')
  openNew([makeLine(null, 1, {
    name: `Photo mix 4R (${Math.min(items.value.length, 8) || 8} photos)`,
    materials: paper ? [{ itemId: paper.id, name: paper.name, unit: paper.unit, qty: 1, unitCost: paper.packSize ? paper.packCost / paper.packSize : 0 }] : [],
  })])
}

watch(() => [items.value.length, items.value.map(i => `${i.id}:${i.rot}:${i.fit}`).join(), mx.border, mx.cut, mx.orient, mx.repeat, calKey.value], render)
onMounted(render)
</script>

<template>
  <div class="page">
    <ToolHeader title="Photo mix" intro="Up to 8 different photos on one 4R sheet, each with a white frame and cut lines between them." />
    <div class="tool">
      <section class="tray" aria-label="Photo mix preview">
        <img v-if="url" :src="url" alt="4R photo mix sheet preview">
        <div class="stat"><span><b class="tnum">{{ Math.min(items.length, 8) }}</b> / 8 photos</span><span class="muted">{{ pf ? 'portrait' : 'landscape' }} frames · {{ cw.toFixed(0) }} × {{ ch.toFixed(0) }} mm each</span></div>
        <p class="small center">{{ hint }}</p>
      </section>

      <div class="steps">
        <section class="card card-pad step">
          <h2><i>1</i>Photos</h2>
          <div class="btns">
            <label class="btn btn-primary" for="mixfile">Add photos</label><input id="mixfile" type="file" accept="image/*" multiple hidden @change="onFiles">
            <button class="btn" type="button" :disabled="!items.length" @click="clearAll">Clear all</button>
          </div>
          <TransitionGroup v-if="items.length" tag="ul" name="list" class="thumbs">
            <li v-for="(it, i) in items" :key="it.id">
              <img :src="it.src" alt="">
              <span class="nm">{{ i + 1 }}. {{ it.name }}</span>
              <div class="acts">
                <button class="btn btn-sm" type="button" @click="it.rot = (it.rot + 90) % 360">Rotate</button>
                <button class="btn btn-sm" type="button" @click="it.fit = !it.fit">{{ it.fit ? 'Fill frame' : 'Show whole' }}</button>
                <button v-if="i > 0" class="btn btn-sm" type="button" @click="move(i)">Move up</button>
                <button class="btn btn-sm btn-ghost" type="button" @click="remove(i)">Remove</button>
              </div>
            </li>
          </TransitionGroup>
          <p class="small">Photos are cropped to fill their frame and turned automatically to match it. Use "Show whole" to fit the entire photo instead.</p>
        </section>

        <section class="card card-pad step">
          <h2><i>2</i>Layout</h2>
          <div class="grid-2">
            <label class="field"><span>Photo shape</span><select v-model="mx.orient" class="select"><option value="auto">Auto (match most photos)</option><option value="portrait">Portrait frames (4 × 2)</option><option value="landscape">Landscape frames (2 × 4)</option></select></label>
            <label class="field"><span>White frame (mm)</span><input class="input" type="number" min="0" max="10" step="0.5" :value="mx.border" @input="(e) => { const v = parseFloat((e.target as HTMLInputElement).value); if (Number.isFinite(v)) mx.border = Math.min(10, Math.max(0, v)) }"></label>
          </div>
          <div class="btns">
            <label class="check"><input v-model="mx.cut" type="checkbox">Cut lines</label>
            <label class="check"><input v-model="mx.repeat" type="checkbox">Repeat photos to fill 8</label>
          </div>
          <p class="small">Each frame is 38 × 51 mm, a quarter of a 4R split in half.</p>
        </section>

        <section class="card card-pad step">
          <h2><i>3</i>Save, print and record</h2>
          <div class="btns">
            <button class="btn btn-primary" type="button" :disabled="!url" @click="download"><Icon name="download" />Download 4R JPG</button>
            <button class="btn" type="button" @click="recordSale"><Icon name="plus" />Record sale</button>
          </div>
          <p class="small">Print borderless on 4R at actual size, then cut along the lines.<template v-if="!mixService"> Tip: add a "Photo mix" service to the Price menu and Record sale will use its price.</template></p>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.thumbs { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.thumbs li { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 6px 12px; align-items: center; border: 1px solid var(--line); border-radius: var(--radius); padding: 8px; }
.thumbs img { width: 56px; height: 56px; object-fit: cover; border-radius: var(--radius-s); grid-row: span 2; background: #fff; }
.nm { font-size: 13.5px; font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acts { display: flex; flex-wrap: wrap; gap: 6px; }
</style>
