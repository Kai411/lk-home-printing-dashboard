<script setup lang="ts">
import type { OrderLine } from '~/composables/useShop'
import { lineTotal, lineCost, costPerUnit } from '~/composables/useShop'

const { data, makeLine, materialsFor, saveOrder, itemById } = useShop()
const { state, close } = useOrderModal()
const { toast } = useToast()
const d = computed(() => state.value.draft)

const PAYMENTS = ['Cash', 'Bank transfer', 'E-wallet', 'Card']

function pickService(l: OrderLine, id: string) {
  const fresh = makeLine(id || null, l.qty || 1)
  Object.assign(l, { serviceId: fresh.serviceId, name: fresh.name, unitPrice: fresh.unitPrice, inkCost: fresh.inkCost, inkRaw: fresh.inkRaw, materials: fresh.materials })
}
function setQty(l: OrderLine, v: string) {
  const q = Math.max(0, n(v))
  const s = data.value.services.find(x => x.id === l.serviceId)
  if (s) l.materials = materialsFor(s.materials, q)
  else if (l.qty > 0) l.materials = l.materials.map(m => ({ ...m, qty: (m.qty / l.qty) * q }))
  l.qty = q
}
// Custom lines can name one material and how many units one item uses
function customMat(l: OrderLine) { return l.materials[0] }
function setCustomMat(l: OrderLine, itemId: string, per: number) {
  const it = itemById(itemId)
  l.materials = it ? [{ itemId: it.id, name: it.name, unit: it.unit, qty: per * l.qty, unitCost: costPerUnit(it) }] : []
}
const perUnit = (l: OrderLine) => (l.qty > 0 && l.materials[0] ? l.materials[0].qty / l.qty : 1)

function addLine() { d.value!.lines.push(makeLine(null)) }
function removeLine(i: number) { d.value!.lines.splice(i, 1); if (!d.value!.lines.length) addLine() }

const subtotal = computed(() => d.value ? d.value.lines.reduce((s, l) => s + lineTotal(l), 0) : 0)
const total = computed(() => Math.max(0, subtotal.value - n(d.value?.discount)))
const matCost = computed(() => d.value ? d.value.lines.reduce((s, l) => s + l.materials.reduce((a, m) => a + m.qty * m.unitCost, 0), 0) : 0)
const inkCost = computed(() => d.value ? d.value.lines.reduce((s, l) => s + l.inkCost * l.qty, 0) : 0)
const profit = computed(() => total.value - matCost.value - inkCost.value)

// Stock check, counting back what this order already took when editing
const shortages = computed(() => {
  if (!d.value) return []
  const need: Record<string, number> = {}
  for (const l of d.value.lines) for (const m of l.materials) need[m.itemId] = (need[m.itemId] || 0) + m.qty
  const prev = d.value.id ? data.value.orders.find(o => o.id === d.value!.id) : undefined
  if (prev) for (const l of prev.lines) for (const m of l.materials) need[m.itemId] = (need[m.itemId] || 0) - m.qty
  return Object.entries(need).flatMap(([id, q]) => { const it = itemById(id); return it && q > it.stock ? [{ name: it.name, short: q - it.stock, unit: it.unit }] : [] })
})
const noCost = computed(() => {
  const ids = new Set(d.value?.lines.flatMap(l => l.materials.map(m => m.itemId)) || [])
  return [...ids].map(id => itemById(id)).filter(it => it && it.packCost <= 0).map(it => it!.name)
})

const valid = computed(() => d.value && d.value.lines.some(l => l.name.trim() && l.qty > 0))
const saving = ref(false)
async function submit() {
  if (!d.value || !valid.value || saving.value) return
  saving.value = true
  try {
    const o = await saveOrder({ ...d.value, discount: Math.max(0, n(d.value.discount)) } as any)
    toast(`Order #${o.no} saved · ${rm(total.value)}`)
    close()
  } catch (e: any) { toast(e?.statusMessage || 'Could not save the order', 'danger') }
  finally { saving.value = false }
}
</script>

<template>
  <Modal :open="state.open && !!d" :title="d?.id ? 'Edit order' : 'New order'" :width="720" @close="close">
    <form v-if="d" id="order-form" class="form" @submit.prevent="submit">
      <div class="grid-4">
        <label class="field"><span>Date</span><input v-model="d.date" class="input" type="date" required></label>
        <label class="field"><span>Customer</span><input v-model="d.customer" class="input" placeholder="Optional"></label>
        <label class="field"><span>Payment</span><select v-model="d.payment" class="select"><option v-for="p in PAYMENTS" :key="p">{{ p }}</option></select></label>
        <label class="field"><span>Status</span><select v-model="d.status" class="select"><option value="paid">Paid</option><option value="unpaid">Unpaid</option></select></label>
      </div>

      <div class="lines">
        <div class="lines-head"><span class="label">Items</span><span class="small">Pick from the price menu, or choose Custom item</span></div>
        <TransitionGroup tag="ul" name="list" class="line-list">
          <li v-for="(l, i) in d.lines" :key="l.id" class="line">
            <div class="line-main">
              <label class="field svc"><span class="sr">Item</span>
                <select class="select" :value="l.serviceId || ''" @change="pickService(l, ($event.target as HTMLSelectElement).value)">
                  <option value="">Custom item</option>
                  <option v-for="s in data.services" :key="s.id" :value="s.id">{{ s.name }} · {{ rm(s.price) }}</option>
                </select>
              </label>
              <div class="qty stepper" role="group" aria-label="Quantity">
                <button type="button" class="btn btn-icon" aria-label="One less" :disabled="l.qty <= 1" @click="setQty(l, String(Math.max(1, Math.ceil(l.qty) - 1)))"><Icon name="minus" /></button>
                <input class="input tnum" type="number" min="0" step="1" inputmode="numeric" :value="l.qty" aria-label="Quantity" @focus="($event.target as HTMLInputElement).select()" @input="setQty(l, ($event.target as HTMLInputElement).value)">
                <button type="button" class="btn btn-icon" aria-label="One more" @click="setQty(l, String(Math.floor(l.qty) + 1))"><Icon name="plus" /></button>
              </div>
              <label class="field price"><span class="sr">Unit price</span><div class="prefix"><em>RM</em><input v-model.number="l.unitPrice" class="input" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Unit price"></div></label>
              <div class="amt tnum">{{ rm(lineTotal(l)) }}</div>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="Remove item" @click="removeLine(i)"><Icon name="x" /></button>
            </div>
            <div v-if="!l.serviceId" class="custom">
              <input v-model="l.name" class="input" placeholder="Describe the item, e.g. A4 colour print" aria-label="Item name">
              <select class="select" :value="customMat(l)?.itemId || ''" aria-label="Material used" @change="setCustomMat(l, ($event.target as HTMLSelectElement).value, perUnit(l))">
                <option value="">No material</option>
                <option v-for="it in data.items" :key="it.id" :value="it.id">{{ it.name }}</option>
              </select>
              <input v-if="customMat(l)" class="input per" type="number" min="0" step="0.5" :value="perUnit(l)" aria-label="Units used per item" title="Units used per item" @input="setCustomMat(l, customMat(l)!.itemId, n(($event.target as HTMLInputElement).value))">
              <input v-model.number="l.inkCost" class="input per" type="number" min="0" step="0.01" aria-label="Ink cost per item (RM)" title="Ink cost per item (RM)" placeholder="Ink RM">
            </div>
            <p v-if="l.materials.length || l.inkCost" class="uses small">
              Uses
              <template v-for="(m, k) in l.materials" :key="m.itemId">{{ k ? ', ' : ' ' }}{{ qtyFmt(m.qty) }} {{ m.unit }}{{ m.qty === 1 ? '' : 's' }} {{ m.name }}</template>
              <template v-if="l.inkCost">{{ l.materials.length ? ' + ' : ' ' }}ink</template>
              · cost {{ rm(lineCost(l)) }}
            </p>
          </li>
        </TransitionGroup>
        <button type="button" class="btn btn-sm" @click="addLine"><Icon name="plus" />Add item</button>
      </div>

      <div class="bottom">
        <label class="field"><span>Note</span><textarea v-model="d.note" class="textarea" rows="2" placeholder="Optional"></textarea></label>
        <dl class="sum">
          <div><dt>Subtotal</dt><dd>{{ rm(subtotal) }}</dd></div>
          <div class="disc"><dt><label for="disc">Discount</label></dt><dd><div class="prefix"><em>RM</em><input id="disc" v-model.number="d.discount" class="input" type="number" min="0" step="0.01" inputmode="decimal"></div></dd></div>
          <div class="tot"><dt>Total</dt><dd>{{ rm(total) }}</dd></div>
          <div><dt>Materials</dt><dd>− {{ rm(matCost) }}</dd></div>
          <div><dt>Ink</dt><dd>− {{ rm(inkCost) }}</dd></div>
          <div class="tot"><dt>Nett profit</dt><dd :class="{ neg: profit < 0 }">{{ rm(profit) }}</dd></div>
        </dl>
      </div>

      <div v-if="shortages.length" class="callout" style="--tone: var(--danger)">
        <div><div class="eyebrow">Not enough stock</div><p class="ink2">{{ shortages.map(s => `${s.name} short by ${qtyFmt(s.short)}`).join(' · ') }}. You can still save; stock will go below zero.</p></div>
      </div>
      <div v-if="noCost.length" class="callout">
        <div><div class="eyebrow">No cost price yet</div><p class="ink2">{{ noCost.join(', ') }}: set the cost price in Inventory so profit is right.</p></div>
      </div>
    </form>
    <template #footer>
      <button class="btn btn-ghost" type="button" @click="close">Cancel</button>
      <button class="btn btn-primary" type="submit" form="order-form" :disabled="!valid || saving">{{ d?.id ? 'Save changes' : 'Save order' }}</button>
    </template>
  </Modal>
</template>

<style scoped>
.form { display: grid; gap: 20px; }
.grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 640px) { .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.lines { display: grid; gap: 10px; justify-items: start; }
.lines-head { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.line-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; width: 100%; }
.line { border: 1px solid var(--line); border-radius: var(--radius); padding: 10px; display: grid; gap: 8px; background: var(--surface); }
.line-main { display: grid; grid-template-columns: minmax(0, 1fr) auto 120px 96px auto; gap: 8px; align-items: center; }
.amt { text-align: right; font-weight: 550; }
.stepper { display: flex; align-items: center; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--surface); height: var(--control-h); overflow: hidden; }
.stepper .btn { height: 100%; border: 0; border-radius: 0; box-shadow: none; background: transparent; color: var(--ink-2); }
.stepper .input { width: 44px; height: 100%; border: 0; border-radius: 0; padding: 0 2px; text-align: center; font-weight: 550; background: transparent; box-shadow: none; -moz-appearance: textfield; appearance: textfield; }
.stepper .input::-webkit-inner-spin-button, .stepper .input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.stepper:has(.input:focus) { border-color: var(--accent); box-shadow: 0 0 0 3px var(--focus); }
.stepper .input:focus, .stepper .input:focus-visible { outline: none; box-shadow: none; }
@media (hover: hover) and (pointer: fine) { .stepper .btn:hover:not(:disabled) { background: var(--surface-2); color: var(--ink); } }
.custom { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 80px 90px; gap: 8px; }
.uses { padding-left: 2px; }
@media (max-width: 640px) {
  .line-main { grid-template-columns: minmax(0, 1fr) auto auto; }
  .line-main .svc { grid-column: 1 / -1; }
  .line-main .amt { grid-column: 1; text-align: left; }
  .line-main .price { grid-column: 1; grid-row: 2; }
  .line-main .qty { grid-row: 2; grid-column: 2; }
  .line-main .amt { grid-row: 3; }
  .line-main > button { grid-row: 2; grid-column: 3; }
  .custom { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .custom > .input:first-child { grid-column: 1 / -1; }
}
.bottom { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 20px; align-items: start; }
@media (max-width: 640px) { .bottom { grid-template-columns: minmax(0, 1fr); } }
.sum { margin: 0; display: grid; gap: 6px; font-size: 13.5px; }
.sum > div { display: flex; justify-content: space-between; align-items: center; gap: 12px; color: var(--ink-2); }
.sum dd { margin: 0; font-variant-numeric: tabular-nums; }
.sum .tot { color: var(--ink); font-weight: 650; font-size: 14px; padding-top: 6px; border-top: 1px solid var(--line); }
.sum .disc .input { width: 120px; height: var(--control-h-sm); }
.neg { color: var(--danger); }
</style>
