<script setup lang="ts">
import { inkCalibration, inkRates, type Printer, type Tank } from '~/composables/useShop'
const { data, savePrinter, deletePrinter, checkPrinter, refill, itemById } = useShop()

// Automatic check over the network (the laptop asks the printer every 15 minutes)
const checking = ref<string | null>(null)
async function checkNow(p: Printer) {
  checking.value = p.id
  try { const r = await checkPrinter(p.id); toast(r.online ? (r.levelsReported ? 'Ink levels updated from the printer' : 'Printer is online but does not report ink levels') : `Couldn't reach the printer: ${r.lastError}`, r.online ? 'ok' : 'warn') }
  catch (e: any) { toast(e?.data?.statusMessage || 'Check failed', 'danger') }
  finally { checking.value = null }
}
const test = ref<{ busy: boolean; ok?: boolean; text?: string }>({ busy: false })
async function testAddress() {
  if (!setup.value?.ipp) return
  test.value = { busy: true }
  try {
    const r = await $fetch<{ model: string; markers: { name: string; level: number | null }[] }>('/api/printers/test', { method: 'POST', body: { ipp: setup.value.ipp } })
    const lv = r.markers.filter(m => m.level != null)
    test.value = { busy: false, ok: true, text: `Found ${r.model || 'the printer'}. ` + (lv.length ? `Ink: ${lv.map(m => `${m.name} ${m.level}%`).join(', ')}.` : 'It answered, but does not report ink levels, so keep entering them by hand.') }
    if (r.model && !setup.value.name) setup.value.name = r.model
  } catch (e: any) { test.value = { busy: false, ok: false, text: e?.data?.statusMessage || 'Could not reach the printer' } }
}
const stateText = (p: Printer) => {
  if (!p.ipp) return ''
  if (p.online === false) return 'Offline'
  if (p.online == null) return 'Not checked yet'
  const r = (p.reasons || []).filter(x => !/-report$/.test(x))
  if (r.some(x => /media-empty|media-needed/.test(x))) return 'Out of paper'
  if (r.some(x => /media-jam/.test(x))) return 'Paper jam'
  if (r.some(x => /marker-supply-empty/.test(x))) return 'Ink empty'
  if (r.some(x => /cover-open|door-open/.test(x))) return 'Cover open'
  return p.state === 'printing' ? 'Printing' : p.state === 'stopped' ? 'Stopped' : 'Online'
}
const stateTone = (p: Printer) => (p.online === false ? 'st-out' : ['Online', 'Printing'].includes(stateText(p)) ? 'st-ok' : p.online == null ? 'st-none' : 'st-low')
const { toast } = useToast()

// Quick level update: sliders for every tank, saved together
const levels = ref<Printer | null>(null)
function openLevels(p: Printer) { levels.value = JSON.parse(JSON.stringify(p)) }
async function saveLevels() {
  const p = levels.value; if (!p) return
  try { await savePrinter({ ...p, checkedAt: new Date().toISOString() }); toast('Ink levels saved'); levels.value = null }
  catch { toast('Could not save', 'danger') }
}

// Set up printer: name, tanks, low level, linked ink bottle
const setup = ref<Printer | null>(null)
const isNew = ref(false)
function add() { test.value = { busy: false }; isNew.value = true; setup.value = { id: '', name: '', ipp: '', checkedAt: '', tanks: ['Black', 'Cyan', 'Magenta', 'Yellow'].map(c => ({ id: uid(), colour: c, level: 100, lowAt: 20, inkItemId: null, bottleCost: 0, yield: 0 })) } }
function edit(p: Printer) { test.value = { busy: false }; isNew.value = false; setup.value = JSON.parse(JSON.stringify(p)) }
async function saveSetup() {
  const p = setup.value; if (!p) return
  try { await savePrinter({ ...p, id: p.id || undefined, name: p.name.trim() || 'Printer' }); toast('Printer saved'); setup.value = null }
  catch { toast('Could not save', 'danger') }
}
const toDelete = ref<Printer | null>(null)
async function confirmDelete() { const p = toDelete.value; toDelete.value = null; setup.value = null; if (p) { await deletePrinter(p.id); toast(`${p.name} removed`) } }

const refilling = ref<{ p: Printer; t: Tank } | null>(null)
async function doRefill() {
  const r = refilling.value; refilling.value = null; if (!r) return
  try { const res = await refill(r.p.id, r.t.id); toast(res.item ? `${r.t.colour} refilled · ${res.item.name} now ${qtyFmt(res.item.stock)}` : `${r.t.colour} marked full`) }
  catch { toast('Could not save', 'danger') }
}
const calib = computed(() => inkCalibration(data.value.printers, data.value.orders))
const rates = computed(() => inkRates(data.value.printers))
const low = (p: Printer) => p.tanks.filter(t => t.level <= t.lowAt)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">Shop</div><h1>Printers</h1><p>Ink reserve for each printer. Check the tanks or the printer's ink screen, then update the levels here.</p></div>
      <div class="actions"><button class="btn" type="button" @click="add"><Icon name="plus" />Add printer</button></div>
    </div>

    <div class="grid">
      <section v-for="p in data.printers" :key="p.id" class="card">
        <div class="card-head">
          <div>
            <h2>{{ p.name }}</h2>
            <div class="small">{{ low(p).length ? `${low(p).map(t => t.colour).join(', ')} running low` : 'All tanks above their low level' }}</div>
          </div>
          <span v-if="p.ipp" class="status" :class="stateTone(p)">{{ stateText(p) }}</span>
          <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Set up ${p.name}`" @click="edit(p)"><Icon name="edit" /></button>
        </div>
        <div class="card-body stack-s">
          <PrinterStatus :printer="p" />
          <p v-if="p.ipp && p.online === false && p.lastError" class="small">Last check: {{ p.lastError }}</p>
          <p v-else-if="p.ipp && p.online && !p.levelsReported" class="small">This printer doesn't report ink levels, so update them by hand.</p>
          <div v-if="p.ipp"><button class="btn btn-sm" type="button" :disabled="checking === p.id" @click="checkNow(p)">{{ checking === p.id ? 'Checking…' : 'Check printer now' }}</button></div>
          <div class="refills">
            <span class="small">Refilled a tank?</span>
            <button v-for="t in p.tanks" :key="t.id" class="btn btn-sm" type="button" @click="refilling = { p, t }"><Icon name="refill" />{{ t.colour }}</button>
          </div>
          <button class="btn btn-primary" type="button" @click="openLevels(p)">Update ink levels</button>
        </div>
      </section>
      <section v-if="!data.printers.length" class="card"><div class="empty">No printer yet.<button class="btn btn-sm" type="button" @click="add">Add printer</button></div></section>
    </div>

    <section class="card ink-card">
      <div class="card-head"><div><h2>Ink cost estimate</h2><div class="small">Used to work out nett profit on every order</div></div></div>
      <div class="card-body">
        <p v-if="!rates" class="ink2">Enter bottle prices and pages per bottle in Printer setup to start estimating ink cost.</p>
        <template v-else>
          <dl class="rates">
            <div><dt>Black, per page of text</dt><dd>RM {{ rates.k.toFixed(3) }}</dd></div>
            <div><dt>Colour, per page (C+M+Y)</dt><dd>RM {{ rates.c.toFixed(3) }}</dd></div>
            <div><dt>Full-colour A4 (photo, sticker)</dt><dd>{{ rm((2 * rates.k + 8 * rates.c) * calib.factor) }}</dd></div>
            <div><dt>Full-colour 4R</dt><dd>{{ rm((2 * rates.k + 8 * rates.c) * 0.25 * calib.factor) }}</dd></div>
          </dl>
          <p class="small">
            <template v-if="calib.ready">Since {{ dayLabel(calib.since) }} the printer used about {{ rm(calib.measured) }} of ink and orders estimated {{ rm(calib.estimated) }}, so estimates are corrected ×{{ calib.factor.toFixed(2) }} automatically.</template>
            <template v-else-if="calib.since">Measuring real ink use since {{ dayLabel(calib.since) }} ({{ rm(calib.measured) }} so far). Once there is enough, estimates correct themselves to match what the printer really uses.</template>
            <template v-else>Add the printer's network address and the dashboard will measure real ink use from the tank levels, then correct these estimates automatically.</template>
          </p>
        </template>
      </div>
    </section>

    <p class="small note">Add the printer's network address (Printer setup) and the laptop running the dashboard asks the printer for its ink levels every 15 minutes. That works for Wi-Fi or network printers that report levels. USB printers, and ink tank printers that can't measure their own ink, stay manual. Link each tank to an ink bottle in Inventory and a refill takes one bottle out of stock.</p>

    <Modal :open="!!levels" :title="`Ink levels · ${levels?.name || ''}`" :width="460" @close="levels = null">
      <form v-if="levels" id="lv-form" class="form" @submit.prevent="saveLevels">
        <div v-for="t in levels.tanks" :key="t.id" class="lv">
          <div class="lv-h"><span class="label">{{ t.colour }}</span><span class="tnum">{{ Math.round(t.level) }}%</span></div>
          <input v-model.number="t.level" type="range" min="0" max="100" step="5" :aria-label="`${t.colour} level`">
        </div>
      </form>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="levels = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="lv-form">Save levels</button>
      </template>
    </Modal>

    <Modal :open="!!setup" :title="isNew ? 'Add printer' : 'Printer setup'" :width="600" @close="setup = null">
      <form v-if="setup" id="setup-form" class="form" @submit.prevent="saveSetup">
        <label class="field"><span>Name</span><input v-model="setup.name" class="input" placeholder="e.g. Epson L3250"></label>
        <div class="field">
          <span>Network address (for automatic ink checks)</span>
          <div class="addr"><input v-model="setup.ipp" class="input" placeholder="e.g. 192.168.1.50" inputmode="url" autocomplete="off"><button class="btn" type="button" :disabled="!setup.ipp || test.busy" @click="testAddress">{{ test.busy ? 'Testing…' : 'Test' }}</button></div>
          <span class="hint">The printer's IP address, from its network settings page or a network status print-out. Leave empty to enter levels by hand. Give the printer a fixed IP in your router so it doesn't change.</span>
          <div v-if="test.text" class="callout" :style="{ '--tone': test.ok ? 'var(--st-done)' : 'var(--danger)' }"><p class="ink2">{{ test.text }}</p></div>
        </div>
        <div class="field">
          <span>Ink tanks</span>
          <ul class="tanks">
            <li class="th small"><span>Colour</span><span>Bottle RM</span><span>Pages / bottle</span><span>Warn at %</span><span>Ink bottle in inventory</span><span /></li>
            <li v-for="(t, i) in setup.tanks" :key="t.id">
              <input v-model="t.colour" class="input" aria-label="Colour">
              <input v-model.number="t.bottleCost" class="input" type="number" min="0" step="0.5" inputmode="decimal" aria-label="Bottle price RM">
              <input v-model.number="t.yield" class="input" type="number" min="0" step="100" aria-label="Pages per bottle">
              <select v-model.number="t.lowAt" class="select" aria-label="Warn at percent"><option v-for="v in warnSteps(90, t.lowAt)" :key="v" :value="v">{{ v ? v + '%' : 'Off' }}</option></select>
              <select v-model="t.inkItemId" class="select" aria-label="Linked ink bottle"><option :value="null">Not linked</option><option v-for="it in data.items" :key="it.id" :value="it.id">{{ it.name }}</option></select>
              <button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="Remove tank" @click="setup.tanks.splice(i, 1)"><Icon name="x" /></button>
            </li>
          </ul>
          <div><button class="btn btn-sm" type="button" @click="setup.tanks.push({ id: uid(), colour: '', level: 100, lowAt: 20, inkItemId: null, bottleCost: 0, yield: 0 })"><Icon name="plus" />Add tank</button></div>
          <span class="hint">Bottle price and pages per bottle (the rated yield on the box) drive the ink cost estimate. Brother BTD60BK black is rated about 6,500 pages, BT5000 colours about 5,000. To link bottles, first add them in Inventory (for example "Brother BTD60BK black ink", unit "bottle").</span>
        </div>
      </form>
      <template #footer>
        <button v-if="!isNew" class="btn btn-danger" type="button" style="margin-right: auto" @click="toDelete = setup">Remove printer</button>
        <button class="btn btn-ghost" type="button" @click="setup = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="setup-form">Save</button>
      </template>
    </Modal>

    <Modal :open="!!refilling" :title="`Refill ${refilling?.t.colour || ''}?`" :width="420" @close="refilling = null">
      <p class="ink2">Sets {{ refilling?.t.colour }} to 100%.<template v-if="refilling?.t.inkItemId && itemById(refilling.t.inkItemId)"> One {{ itemById(refilling.t.inkItemId)!.name }} comes out of stock ({{ qtyFmt(itemById(refilling.t.inkItemId)!.stock) }} left now).</template></p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="refilling = null">Cancel</button>
        <button class="btn btn-primary" type="button" @click="doRefill">Mark refilled</button>
      </template>
    </Modal>

    <Modal :open="!!toDelete" title="Remove this printer?" :width="420" @close="toDelete = null">
      <p class="ink2">{{ toDelete?.name }} and its ink levels will be removed.</p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="toDelete = null">Cancel</button>
        <button class="btn btn-danger" type="button" @click="confirmDelete">Remove</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 24px; }
.stack-s { display: grid; gap: 16px; }
.refills { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.refills .small { margin-right: 4px; }
.note { margin-top: 20px; max-width: 640px; }
.ink-card { margin-top: 24px; }
.rates { margin: 0 0 12px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; }
.rates dt { font-size: 12.5px; color: var(--ink-3); }
.rates dd { margin: 2px 0 0; font-size: 16px; font-weight: 650; font-variant-numeric: tabular-nums; }
.addr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.form { display: grid; gap: 16px; }
.lv { display: grid; gap: 4px; }
.lv-h { display: flex; justify-content: space-between; }
.tanks { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.tanks li { display: grid; grid-template-columns: minmax(0, 1fr) 78px 88px 70px minmax(0, 1.2fr) auto; gap: 8px; align-items: center; }
.tanks .th span { padding-left: 2px; }
@media (max-width: 600px) { .tanks li { grid-template-columns: repeat(3, minmax(0, 1fr)) auto; padding-bottom: 8px; border-bottom: 1px solid var(--line); } .tanks li > select { grid-column: 1 / 4; } .tanks li > input:nth-child(4) { grid-column: 4; grid-row: 2; } .tanks .th { display: none; } }
</style>
