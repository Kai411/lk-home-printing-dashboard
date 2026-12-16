<script setup lang="ts">
import { costPerUnit, serviceCost, materialCost, serviceInk, inkRates, inkCalibration, INK_KINDS, type Service, type Material } from '~/composables/useShop'
const { data, saveService, deleteService, itemById } = useShop()
const { openNew } = useOrderModal()
const { toast } = useToast()

const groups = computed(() => {
  const m = new Map<string, Service[]>()
  for (const s of data.value.services) { const k = s.category || 'Other'; if (!m.has(k)) m.set(k, []); m.get(k)!.push(s) }
  return [...m.entries()]
})
const categories = computed(() => [...new Set(data.value.services.map(s => s.category).filter(Boolean))])

const editing = ref<(Service & { materials: Material[] }) | null>(null)
const isNew = ref(false)
function add() { isNew.value = true; editing.value = { id: '', name: '', category: '', price: 0, inkCost: 0, inkUse: { mode: 'colour', size: 1 }, materials: [{ itemId: data.value.items[0]?.id || '', qty: 1 }] } }
function edit(s: Service) {
  isNew.value = false
  const c = JSON.parse(JSON.stringify(s)); if (!c.inkUse) c.inkUse = { mode: c.inkCost > 0 ? 'manual' : 'none', size: 1 }
  editing.value = c
}
const SIZES = [{ v: 0.25, l: '4R photo (4×6 in)' }, { v: 0.5, l: 'A5 / half A4' }, { v: 1, l: 'A4, one side' }, { v: 2, l: 'A4 two sides, or A3' }]
const sizePreset = computed({
  get: () => (editing.value?.inkUse && SIZES.some(x => x.v === editing.value!.inkUse!.size) ? String(editing.value.inkUse.size) : 'other'),
  set: v => { if (editing.value?.inkUse && v !== 'other') editing.value.inkUse.size = Number(v) },
})
const rates = computed(() => inkRates(data.value.printers))
const calib = computed(() => inkCalibration(data.value.printers, data.value.orders))
const ink = (s: Service) => serviceInk(s, data.value.printers, data.value.orders).cost
const cost = (s: Service) => serviceCost(s, data.value.items, data.value.printers, data.value.orders)
const draftCost = computed(() => editing.value ? cost(editing.value) : 0)
const draftInk = computed(() => editing.value ? ink(editing.value) : 0)
const draftProfit = computed(() => (editing.value ? n(editing.value.price) - draftCost.value : 0))
async function save() {
  const s = editing.value; if (!s || !s.name.trim()) return
  try {
    await saveService({ ...s, id: s.id || undefined, materials: s.materials.filter(m => m.itemId && n(m.qty) > 0) })
    toast(isNew.value ? 'Added to the price menu' : 'Price menu updated'); editing.value = null
  } catch (e: any) { toast(e?.data?.statusMessage || 'Could not save', 'danger') }
}
const toDelete = ref<Service | null>(null)
async function confirmDelete() {
  const s = toDelete.value; toDelete.value = null; editing.value = null; if (!s) return
  try { await deleteService(s.id); toast(`${s.name} removed`) } catch { toast('Could not remove', 'danger') }
}
const uses = (s: Service) => s.materials.map(m => { const it = itemById(m.itemId); return it ? `${qtyFmt(m.qty)} ${it.name}` : '' }).filter(Boolean).join(' + ')
const missingCost = (s: Service) => s.materials.some(m => { const it = itemById(m.itemId); return !it || it.packCost <= 0 })
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">Shop</div><h1>Price menu</h1><p>What you sell, the price, and the stock each one uses. Orders use this to work out cost and profit.</p></div>
      <div class="actions"><button class="btn btn-primary" type="button" @click="add"><Icon name="plus" />Add service</button></div>
    </div>

    <div class="stack">
      <section v-for="[cat, list] in groups" :key="cat" class="card">
        <div class="card-head"><h2>{{ cat }}</h2><span class="small">{{ list.length }} {{ list.length === 1 ? 'item' : 'items' }}</span></div>
        <div class="table-wrap">
          <table class="t">
            <thead><tr><th>Service</th><th class="r">Price</th><th class="r hide-s">Cost</th><th class="r">Profit each</th><th class="acts" /></tr></thead>
            <tbody>
              <tr v-for="s in list" :key="s.id">
                <td>
                  <div class="title">{{ s.name }}</div>
                  <div class="sub">{{ uses(s) || 'No stock used' }}<template v-if="ink(s)"> + ink {{ rm(ink(s)) }}</template></div>
                </td>
                <td class="r">{{ rm(s.price) }}</td>
                <td class="r hide-s muted">{{ rm(cost(s)) }}<span v-if="missingCost(s)" class="status st-low nocost" title="A material has no cost price yet">?</span></td>
                <td class="r strong" :class="{ neg: s.price - cost(s) < 0 }">{{ rm(s.price - cost(s)) }}</td>
                <td class="acts">
                  <button class="btn btn-sm" type="button" @click="openNew([s.id])">Sell</button>
                  <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Edit ${s.name}`" @click="edit(s)"><Icon name="edit" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section v-if="!data.services.length" class="card"><div class="empty">Your price menu is empty.<button class="btn btn-sm" type="button" @click="add">Add service</button></div></section>
      <p class="small">Cost = materials at their Inventory cost price + estimated ink. A "?" means a material has no cost price yet.
        <template v-if="!rates"> Ink estimates start once you enter ink bottle prices under Printers → Printer setup.</template>
        <template v-else-if="calib.ready"> Ink estimates are corrected ×{{ calib.factor.toFixed(2) }} from what the printer actually used.</template></p>
    </div>

    <Modal :open="!!editing" :title="isNew ? 'Add service' : 'Edit service'" :width="560" @close="editing = null">
      <form v-if="editing" id="svc-form" class="form" @submit.prevent="save">
        <label class="field"><span>Name</span><input v-model="editing.name" class="input" required placeholder="e.g. A4 colour print"></label>
        <div class="grid-3">
          <label class="field"><span>Category</span><input v-model="editing.category" class="input" list="cats" placeholder="e.g. Printing"><datalist id="cats"><option v-for="c in categories" :key="c" :value="c" /></datalist></label>
          <label class="field"><span>Selling price</span><div class="prefix"><em>RM</em><input v-model.number="editing.price" class="input" type="number" min="0" step="0.01" inputmode="decimal"></div></label>
        </div>
        <div v-if="editing.inkUse" class="field">
          <span>Ink used per item</span>
          <div class="grid-2">
            <select v-model="editing.inkUse.mode" class="select" aria-label="Kind of print">
              <option value="none">No ink</option>
              <option v-for="(k, key) in INK_KINDS" :key="key" :value="key">{{ k.label }}</option>
              <option value="manual">Set ink cost myself</option>
            </select>
            <div v-if="editing.inkUse.mode === 'manual'" class="prefix"><em>RM</em><input v-model.number="editing.inkCost" class="input" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Ink cost each"></div>
            <div v-else-if="editing.inkUse.mode !== 'none'" class="size">
              <select v-model="sizePreset" class="select" aria-label="Print size"><option v-for="x in SIZES" :key="x.v" :value="String(x.v)">{{ x.l }}</option><option value="other">Other (A4 pages)</option></select>
              <input v-if="sizePreset === 'other'" v-model.number="editing.inkUse.size" class="input" type="number" min="0" step="0.25" aria-label="A4 pages per item">
            </div>
          </div>
          <span v-if="editing.inkUse.mode !== 'none' && editing.inkUse.mode !== 'manual'" class="hint">
            <template v-if="rates">Estimated {{ rm(draftInk) }} each, from your ink bottle prices{{ calib.ready ? `, corrected ×${calib.factor.toFixed(2)} by what the printer actually used` : '' }}.</template>
            <template v-else>Enter your ink bottle prices under Printers → Printer setup to get an estimate.</template>
          </span>
        </div>
        <div class="field">
          <span>Stock used per item sold</span>
          <ul class="mats">
            <li v-for="(m, i) in editing.materials" :key="i">
              <select v-model="m.itemId" class="select" aria-label="Material"><option v-for="it in data.items" :key="it.id" :value="it.id">{{ it.name }}</option></select>
              <input v-model.number="m.qty" class="input" type="number" min="0" step="0.5" inputmode="decimal" aria-label="Units used">
              <span class="small unit">{{ itemById(m.itemId)?.unit || 'unit' }}s · {{ rm(costPerUnit(itemById(m.itemId) || { packSize: 1, packCost: 0 }) * n(m.qty)) }}</span>
              <button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="Remove material" @click="editing.materials.splice(i, 1)"><Icon name="x" /></button>
            </li>
          </ul>
          <div><button class="btn btn-sm" type="button" :disabled="!data.items.length" @click="editing.materials.push({ itemId: data.items[0]!.id, qty: 1 })"><Icon name="plus" />Add material</button></div>
        </div>
        <dl class="sum">
          <div><dt>Materials</dt><dd>{{ rm(editing ? materialCost(editing, data.items) : 0) }}</dd></div>
          <div><dt>Ink (estimate)</dt><dd>{{ rm(draftInk) }}</dd></div>
          <div><dt>Cost each</dt><dd>{{ rm(draftCost) }}</dd></div>
          <div class="tot"><dt>Profit each</dt><dd :class="{ neg: draftProfit < 0 }">{{ rm(draftProfit) }}</dd></div>
        </dl>
      </form>
      <template #footer>
        <button v-if="!isNew" class="btn btn-danger" type="button" style="margin-right: auto" @click="toDelete = editing">Remove</button>
        <button class="btn btn-ghost" type="button" @click="editing = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="svc-form" :disabled="!editing?.name.trim()">Save</button>
      </template>
    </Modal>

    <Modal :open="!!toDelete" title="Remove from price menu?" :width="420" @close="toDelete = null">
      <p class="ink2">{{ toDelete?.name }} will be removed from the menu. Past orders keep their prices and profit.</p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="toDelete = null">Cancel</button>
        <button class="btn btn-danger" type="button" @click="confirmDelete">Remove</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.form { display: grid; gap: 16px; }
.mats { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.mats li { display: grid; grid-template-columns: minmax(0, 1fr) 76px 120px auto; gap: 8px; align-items: center; }
@media (max-width: 520px) { .mats li { grid-template-columns: minmax(0, 1fr) 70px auto; } .mats .unit { display: none; } }
.strong { font-weight: 650; }
.neg { color: var(--danger); }
.nocost { margin-left: 6px; }
.size { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.size .input { width: 80px; }
.sum { margin: 0; display: grid; gap: 6px; font-size: 13.5px; padding: 12px 14px; background: var(--surface-2); border-radius: var(--radius); }
.sum > div { display: flex; justify-content: space-between; color: var(--ink-2); }
.sum dd { margin: 0; font-variant-numeric: tabular-nums; }
.sum .tot { color: var(--ink); font-weight: 650; }
@media (max-width: 640px) { .hide-s { display: none; } }
</style>
