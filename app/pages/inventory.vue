<script setup lang="ts">
import { costPerUnit, stockState, type Item } from '~/composables/useShop'
const { data, saveItem, deleteItem, restock } = useShop()
const { toast } = useToast()

const value = computed(() => data.value.items.reduce((s, i) => s + Math.max(0, i.stock) * costPerUnit(i), 0))
const spentMonth = computed(() => { const m = isoDay().slice(0, 7); return data.value.restocks.filter(r => r.date.startsWith(m)).reduce((s, r) => s + r.cost, 0) })
const stateLabel = { ok: 'In stock', low: 'Low', out: 'Out' }
const usedIn = (id: string) => data.value.services.filter(s => s.materials.some(m => m.itemId === id)).length

// Add or edit an item
const editing = ref<Item | null>(null)
const isNew = ref(false)
function add() { isNew.value = true; editing.value = { id: '', name: '', unit: 'sheet', packSize: 100, packCost: 0, stock: 0, lowAt: 20 } }
function edit(i: Item) { isNew.value = false; editing.value = { ...i } }
async function save() {
  const it = editing.value; if (!it || !it.name.trim()) return
  try { await saveItem({ ...it, id: it.id || undefined }); toast(isNew.value ? `${it.name} added` : `${it.name} saved`); editing.value = null }
  catch (e: any) { toast(e?.data?.statusMessage || 'Could not save', 'danger') }
}
const toDelete = ref<Item | null>(null)
async function confirmDelete() {
  const it = toDelete.value; toDelete.value = null; editing.value = null; if (!it) return
  try { await deleteItem(it.id); toast(`${it.name} removed`) } catch { toast('Could not remove', 'danger') }
}

// Restock
const rs = ref<{ item: Item; packs: number; packCost: number; loose: number; date: string; note: string } | null>(null)
function openRestock(i: Item) { rs.value = { item: i, packs: 1, packCost: i.packCost, loose: 0, date: isoDay(), note: '' } }
const rsQty = computed(() => (rs.value ? n(rs.value.packs) * rs.value.item.packSize + n(rs.value.loose) : 0))
async function doRestock() {
  const r = rs.value; if (!r || !rsQty.value) return
  try {
    await restock({ itemId: r.item.id, packs: n(r.packs), packCost: n(r.packCost), loose: n(r.loose), date: r.date, note: r.note })
    toast(`Added ${qtyFmt(rsQty.value)} ${r.item.unit}s of ${r.item.name}`); rs.value = null
  } catch (e: any) { toast(e?.data?.statusMessage || 'Could not add stock', 'danger') }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div><div class="eyebrow">Shop</div><h1>Inventory</h1><p>Paper and supplies, what each one costs you, and how much is left. Orders take stock out automatically.</p></div>
      <div class="actions"><button class="btn btn-primary" type="button" @click="add"><Icon name="plus" />Add item</button></div>
    </div>

    <div class="stack">
      <section class="kpis">
        <div class="card kpi"><div class="eyebrow">Stock value</div><div class="mid tnum">{{ rm(value) }}</div><div class="small">At cost price</div></div>
        <div class="card kpi"><div class="eyebrow">Bought this month</div><div class="mid tnum">{{ rm(spentMonth) }}</div><div class="small">From restocks</div></div>
        <div class="card kpi"><div class="eyebrow">Need restock</div><div class="mid tnum">{{ data.items.filter(i => stockState(i) !== 'ok').length }}</div><div class="small">Low or out</div></div>
      </section>

      <section class="card">
        <div class="table-wrap">
          <table class="t">
            <thead><tr><th>Item</th><th class="r">Cost price</th><th class="r hide-s">Per unit</th><th class="r">In stock</th><th class="hide-m">Status</th><th class="acts" /></tr></thead>
            <tbody>
              <tr v-for="i in data.items" :key="i.id">
                <td><div class="title">{{ i.name }}</div><div class="sub">Pack of {{ qtyFmt(i.packSize) }} {{ i.unit }}s<template v-if="usedIn(i.id)"> · used in {{ usedIn(i.id) }} {{ usedIn(i.id) === 1 ? 'service' : 'services' }}</template></div></td>
                <td class="r">
                  <template v-if="i.packCost > 0">{{ rm(i.packCost) }}<span class="muted"> /pack</span></template>
                  <button v-else class="btn btn-sm" type="button" @click="edit(i)">Set cost</button>
                </td>
                <td class="r hide-s muted">{{ i.packCost > 0 ? 'RM ' + costPerUnit(i).toFixed(3) : '–' }}</td>
                <td class="r strong">{{ qtyFmt(i.stock) }}</td>
                <td class="hide-m"><span class="status" :class="'st-' + stockState(i)">{{ stateLabel[stockState(i)] }}</span></td>
                <td class="acts">
                  <button class="btn btn-sm" type="button" @click="openRestock(i)"><Icon name="plus" />Restock</button>
                  <button class="btn btn-ghost btn-icon btn-sm" type="button" :aria-label="`Edit ${i.name}`" @click="edit(i)"><Icon name="edit" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!data.items.length" class="empty">No items yet.<button class="btn btn-sm" type="button" @click="add">Add item</button></div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Restock history</h2><div class="small">What you bought and when</div></div></div>
        <ul v-if="data.restocks.length" class="rows">
          <li v-for="r in data.restocks.slice(0, 20)" :key="r.id" class="row">
            <div><div class="title">{{ r.name }}</div><div class="meta">{{ dayLabel(r.date) }} · +{{ qtyFmt(r.qty) }} {{ r.unit }}s<template v-if="r.note"> · {{ r.note }}</template></div></div>
            <div class="end">{{ rm(r.cost) }}</div>
          </li>
        </ul>
        <div v-else class="empty">Nothing restocked yet. Use Restock when you buy paper.</div>
      </section>
    </div>

    <Modal :open="!!editing" :title="isNew ? 'Add item' : 'Edit item'" :width="500" @close="editing = null">
      <form v-if="editing" id="item-form" class="form" @submit.prevent="save">
        <label class="field"><span>Name</span><input v-model="editing.name" class="input" required placeholder="e.g. A4 80gsm"></label>
        <div class="grid-3">
          <label class="field"><span>Unit</span><input v-model="editing.unit" class="input" placeholder="sheet"></label>
          <label class="field"><span>Units per pack</span><input v-model.number="editing.packSize" class="input" type="number" min="1" step="1"></label>
          <label class="field"><span>Pack cost price</span><div class="prefix"><em>RM</em><input v-model.number="editing.packCost" class="input" type="number" min="0" step="0.01" inputmode="decimal"></div></label>
        </div>
        <div class="grid-2">
          <label class="field"><span>In stock now ({{ editing.unit || 'unit' }}s)</span><input v-model.number="editing.stock" class="input" type="number" step="1"></label>
          <label class="field"><span>Warn when at or below</span><select v-model.number="editing.lowAt" class="select"><option v-for="v in warnSteps(1000, editing.lowAt)" :key="v" :value="v">{{ v ? `${v} ${editing.unit || 'unit'}s` : 'Off' }}</option></select></label>
        </div>
        <p class="small">Cost per {{ editing.unit || 'unit' }}: <b class="ink2">RM {{ costPerUnit(editing).toFixed(3) }}</b>. Use Restock instead of editing the count when you buy more, so it shows in your spending.</p>
      </form>
      <template #footer>
        <button v-if="!isNew" class="btn btn-danger" type="button" style="margin-right: auto" @click="toDelete = editing">Remove</button>
        <button class="btn btn-ghost" type="button" @click="editing = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="item-form" :disabled="!editing?.name.trim()">Save</button>
      </template>
    </Modal>

    <Modal :open="!!rs" :title="`Restock ${rs?.item.name || ''}`" :width="460" @close="rs = null">
      <form v-if="rs" id="rs-form" class="form" @submit.prevent="doRestock">
        <div class="grid-2">
          <label class="field"><span>Packs bought</span><input v-model.number="rs.packs" class="input" type="number" min="0" step="1"></label>
          <label class="field"><span>Price per pack</span><div class="prefix"><em>RM</em><input v-model.number="rs.packCost" class="input" type="number" min="0" step="0.01" inputmode="decimal"></div></label>
          <label class="field"><span>Loose {{ rs.item.unit }}s (optional)</span><input v-model.number="rs.loose" class="input" type="number" step="1"></label>
          <label class="field"><span>Date</span><input v-model="rs.date" class="input" type="date"></label>
        </div>
        <label class="field"><span>Note</span><input v-model="rs.note" class="input" placeholder="Shop or supplier, optional"></label>
        <p class="small">Adds <b class="ink2">{{ qtyFmt(rsQty) }} {{ rs.item.unit }}s</b> ({{ qtyFmt(rs.item.stock) }} → {{ qtyFmt(rs.item.stock + rsQty) }}). The pack price becomes this item's cost price.</p>
      </form>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="rs = null">Cancel</button>
        <button class="btn btn-primary" type="submit" form="rs-form" :disabled="!rsQty">Add stock</button>
      </template>
    </Modal>

    <Modal :open="!!toDelete" title="Remove this item?" :width="420" @close="toDelete = null">
      <p class="ink2">{{ toDelete?.name }} will be removed from inventory. Services that use it will stop counting its cost. Past orders are not changed.</p>
      <template #footer>
        <button class="btn btn-ghost" type="button" @click="toDelete = null">Cancel</button>
        <button class="btn btn-danger" type="button" @click="confirmDelete">Remove</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 640px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.kpi { padding: 16px; display: grid; gap: 4px; }
.mid { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; }
.form { display: grid; gap: 16px; }
.strong { font-weight: 650; }
@media (max-width: 900px) { .hide-m { display: none; } }
@media (max-width: 640px) { .hide-s { display: none; } }
</style>
